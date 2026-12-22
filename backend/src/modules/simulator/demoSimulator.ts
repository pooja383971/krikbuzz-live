import type { Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../db/prisma';
import { generateAndSaveCommentary, generateInningsSummary } from '../ai/ai.service';
import { lockOverPredictions, scoreCompletedOverPredictions } from '../predictions/predictions.service';
import { realtimeHub, serializeBallRecord } from '../realtime/realtimeHub';
import {
  computeInningsScorecard,
  deriveNextCreaseState,
  resolveDeliveryOutcome,
  type DeliveryTypeValue,
  type ScoringBallInput,
} from '../scoring/scoringEngine';

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'stumped', 'run out'];

function weightedRandomDelivery(): { deliveryType: DeliveryTypeValue; extraRuns?: number; batRunsOnNoBall?: number; wicketType?: string } {
  const roll = Math.random() * 100;
  if (roll < 27) return { deliveryType: 'DOT' };
  if (roll < 57) return { deliveryType: 'SINGLE' };
  if (roll < 66) return { deliveryType: 'TWO' };
  if (roll < 67.5) return { deliveryType: 'THREE' };
  if (roll < 80) return { deliveryType: 'FOUR' };
  if (roll < 87) return { deliveryType: 'SIX' };
  if (roll < 92) {
    return {
      deliveryType: 'WICKET',
      wicketType: WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)],
    };
  }
  if (roll < 96) return { deliveryType: 'WIDE', extraRuns: 1 };
  if (roll < 98) {
    return { deliveryType: 'NO_BALL', batRunsOnNoBall: Math.random() < 0.35 ? 4 : Math.random() < 0.5 ? 1 : 0 };
  }
  if (roll < 99) return { deliveryType: 'BYE', extraRuns: 1 };
  return { deliveryType: 'LEG_BYE', extraRuns: Math.random() < 0.3 ? 2 : 1 };
}

function buildDeliveryDescription(params: {
  overNumber: number;
  ballNumber: number;
  isLegal: boolean;
  deliveryType: DeliveryTypeValue;
  strikerName: string;
  bowlerName: string;
  totalRuns: number;
  extras: number;
  runsOffBat: number;
  wicketType: string | null;
}): string {
  const label = `${params.overNumber - 1}.${params.isLegal ? params.ballNumber : Math.max(0, params.ballNumber - 1)}`;
  if (params.deliveryType === 'WICKET') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — OUT! (${params.wicketType ?? 'caught'})`;
  }
  if (params.deliveryType === 'WIDE') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — Wide (${params.extras} extra)`;
  }
  if (params.deliveryType === 'NO_BALL') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — No ball (${params.totalRuns} run${params.totalRuns !== 1 ? 's' : ''})`;
  }
  if (params.deliveryType === 'BYE') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — ${params.extras} bye`;
  }
  if (params.deliveryType === 'LEG_BYE') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — ${params.extras} leg bye`;
  }
  if (params.deliveryType === 'FOUR') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — FOUR!`;
  }
  if (params.deliveryType === 'SIX') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — SIX!`;
  }
  if (params.deliveryType === 'DOT') {
    return `${label} ${params.bowlerName} to ${params.strikerName} — No run`;
  }
  return `${label} ${params.bowlerName} to ${params.strikerName} — ${params.runsOffBat} run${params.runsOffBat !== 1 ? 's' : ''}`;
}

export class DemoSimulator {
  private timer: NodeJS.Timeout | null = null;
  private restartTimer: NodeJS.Timeout | null = null;
  private running = false;
  private stepping = false;
  private lastTickAt: Date | null = null;
  private totalSimulatedBalls = 0;

  constructor(
    private readonly matchId: string = env.DEMO_MATCH_ID,
    private readonly intervalMs: number = env.SIMULATOR_INTERVAL_MS,
  ) {}

  isRunning(): boolean {
    return this.running;
  }

  getStatus() {
    return {
      matchId: this.matchId,
      running: this.running,
      intervalMs: this.intervalMs,
      lastTickAt: this.lastTickAt?.toISOString() ?? null,
      totalSimulatedBalls: this.totalSimulatedBalls,
    };
  }

  start(): void {
    if (this.running) return; // Singleton guard — never spin up duplicate timers
    this.running = true;
    console.log(`[SIMULATOR] Starting always-live demo simulator for match "${this.matchId}" every ${this.intervalMs}ms.`);
    this.timer = setInterval(() => {
      void this.stepOnce().catch((err) => {
        console.error('[SIMULATOR] Tick failed:', err instanceof Error ? err.message : err);
      });
    }, this.intervalMs);
    this.timer.unref?.();

    // Update DB flag silently
    void prisma.match
      .update({ where: { id: this.matchId }, data: { simulatorEnabled: true } })
      .catch(() => {});
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    console.log(`[SIMULATOR] Stopped demo simulator for match "${this.matchId}".`);
    void prisma.match
      .update({ where: { id: this.matchId }, data: { simulatorEnabled: false } })
      .catch(() => {});
  }

  /**
   * Starts a fresh match cycle for continuous infinite looping while preserving strictly
   * increasing `Ball.seq` so reconnecting clients NEVER see seq reset backwards!
   */
  async startNewCycle(targetMatchId: string = this.matchId) {
    const match = await prisma.match.findUnique({ where: { id: targetMatchId } });
    if (!match) return null;

    const newCycle = match.currentCycle + 1;
    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.match.update({
        where: { id: match.id },
        data: {
          currentCycle: newCycle,
          currentInningsNumber: 1,
          status: 'LIVE',
          targetScore: null,
          winnerTeamId: null,
          resultText: null,
          completedAt: null,
          startedAt: new Date(),
        },
      });

      await tx.innings.create({
        data: {
          matchId: match.id,
          cycle: newCycle,
          number: 1,
          battingTeamId: match.teamAId,
          bowlingTeamId: match.teamBId,
          status: 'IN_PROGRESS',
          startedAt: new Date(),
        },
      });

      await tx.innings.create({
        data: {
          matchId: match.id,
          cycle: newCycle,
          number: 2,
          battingTeamId: match.teamBId,
          bowlingTeamId: match.teamAId,
          status: 'NOT_STARTED',
        },
      });

      return m;
    });

    realtimeHub.publish({
      type: 'match_update',
      matchId: match.id,
      data: { status: 'LIVE', currentCycle: newCycle, currentInningsNumber: 1, message: 'New match cycle started!' },
    });

    return updated;
  }

  /**
   * Executes a single persisted delivery atomically, broadcasts it via WebSockets immediately,
   * updates prediction locks/scores, handles innings/match transitions, and triggers async AI commentary.
   */
  async stepOnce(options?: { matchId?: string; deliveryType?: DeliveryTypeValue }) {
    const targetMatchId = options?.matchId ?? this.matchId;
    if (this.stepping && targetMatchId === this.matchId) {
      return null; // Prevent overlapping ticks
    }
    this.stepping = true;

    try {
      const match = await prisma.match.findUnique({
        where: { id: targetMatchId },
        include: {
          teamA: { include: { players: { orderBy: { battingOrder: 'asc' } } } },
          teamB: { include: { players: { orderBy: { battingOrder: 'asc' } } } },
        },
      });
      if (!match) return null;

      // If match finished and simulator is running, wait or cycle seamlessly
      if (match.status === 'COMPLETED') {
        if (!this.restartTimer && targetMatchId === this.matchId && this.running) {
          this.restartTimer = setTimeout(() => {
            this.restartTimer = null;
            if (this.running) {
              void this.startNewCycle(targetMatchId);
            }
          }, env.SIMULATOR_RESTART_DELAY_MS);
          this.restartTimer.unref?.();
        }
        return null;
      }

      const activeInningsNumber = match.currentInningsNumber;
      const innings = await prisma.innings.upsert({
        where: {
          matchId_cycle_number: { matchId: match.id, cycle: match.currentCycle, number: activeInningsNumber },
        },
        update: { status: 'IN_PROGRESS' },
        create: {
          matchId: match.id,
          cycle: match.currentCycle,
          number: activeInningsNumber,
          battingTeamId: activeInningsNumber === 1 ? match.teamAId : match.teamBId,
          bowlingTeamId: activeInningsNumber === 1 ? match.teamBId : match.teamAId,
          status: 'IN_PROGRESS',
          target: activeInningsNumber === 2 ? match.targetScore : null,
          startedAt: new Date(),
        },
      });

      const battingTeam = innings.battingTeamId === match.teamAId ? match.teamA : match.teamB;
      const bowlingTeam = innings.bowlingTeamId === match.teamAId ? match.teamA : match.teamB;

      const existingRows = await prisma.ball.findMany({
        where: { matchId: match.id, cycle: match.currentCycle, inningsNumber: activeInningsNumber },
        orderBy: { seq: 'asc' },
      });

      const existingScoringBalls: ScoringBallInput[] = existingRows.map((b) => ({
        seq: b.seq,
        inningsNumber: b.inningsNumber,
        overNumber: b.overNumber,
        ballNumber: b.ballNumber,
        isLegal: b.isLegal,
        deliveryType: b.deliveryType,
        extraType: b.extraType,
        runsOffBat: b.runsOffBat,
        extras: b.extras,
        totalRuns: b.totalRuns,
        isWicket: b.isWicket,
        wicketType: b.wicketType,
        dismissedPlayerId: b.dismissedPlayerId,
        dismissedPlayerName: b.dismissedPlayerName,
        strikerId: b.strikerId,
        strikerName: b.strikerName,
        nonStrikerId: b.nonStrikerId,
        nonStrikerName: b.nonStrikerName,
        bowlerId: b.bowlerId,
        bowlerName: b.bowlerName,
      }));

      const crease = deriveNextCreaseState(existingScoringBalls, battingTeam.players, bowlingTeam.players);

      const chosen = options?.deliveryType
        ? { deliveryType: options.deliveryType }
        : weightedRandomDelivery();
      const outcome = resolveDeliveryOutcome(chosen.deliveryType, {
        extraRuns: chosen.extraRuns,
        batRunsOnNoBall: chosen.batRunsOnNoBall,
        wicketType: chosen.wicketType,
      });

      const nextLegalBallIndex = crease.legalBallsBefore + (outcome.isLegal ? 1 : 0);

      const proposedBall: ScoringBallInput = {
        inningsNumber: activeInningsNumber,
        overNumber: crease.overNumber,
        ballNumber: crease.ballNumber,
        isLegal: outcome.isLegal,
        deliveryType: outcome.deliveryType,
        extraType: outcome.extraType,
        runsOffBat: outcome.runsOffBat,
        extras: outcome.extras,
        totalRuns: outcome.totalRuns,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        dismissedPlayerId: outcome.isWicket ? crease.striker.id : null,
        dismissedPlayerName: outcome.isWicket ? crease.striker.name : null,
        strikerId: crease.striker.id,
        strikerName: crease.striker.name,
        nonStrikerId: crease.nonStriker.id,
        nonStrikerName: crease.nonStriker.name,
        bowlerId: crease.bowler.id,
        bowlerName: crease.bowler.name,
      };

      const nextBallsForScore = [...existingScoringBalls, proposedBall];
      const nextCreaseAfter = deriveNextCreaseState(nextBallsForScore, battingTeam.players, bowlingTeam.players);
      const scorecard = computeInningsScorecard({
        inningsNumber: activeInningsNumber,
        balls: nextBallsForScore,
        oversPerInnings: match.oversPerInnings,
        target: innings.target,
        activeStrikerId: nextCreaseAfter.striker.id,
        activeNonStrikerId: nextCreaseAfter.nonStriker.id,
        activeBowlerId: nextCreaseAfter.bowler.id,
      });

      const description = buildDeliveryDescription({
        overNumber: crease.overNumber,
        ballNumber: crease.ballNumber,
        isLegal: outcome.isLegal,
        deliveryType: outcome.deliveryType,
        strikerName: crease.striker.name,
        bowlerName: crease.bowler.name,
        totalRuns: outcome.totalRuns,
        extras: outcome.extras,
        runsOffBat: outcome.runsOffBat,
        wicketType: outcome.wicketType,
      });

      const maxLegalBalls = match.oversPerInnings * 6;
      const isInningsAllOut = scorecard.wickets >= 10;
      const isInningsOversDone = nextLegalBallIndex >= maxLegalBalls;
      const isChaseComplete = activeInningsNumber === 2 && innings.target !== null && scorecard.runs >= innings.target;
      const isInningsComplete = isInningsAllOut || isInningsOversDone || isChaseComplete;
      const isOverComplete = outcome.isLegal && nextLegalBallIndex % 6 === 0;

      // Persist atomically with strictly monotonic sequence number
      const saved = await prisma.$transaction(async (tx) => {
        const matchWithSeq = await tx.match.update({
          where: { id: match.id },
          data: { nextSeq: { increment: 1 }, status: 'LIVE' },
          select: { nextSeq: true },
        });
        const seq = matchWithSeq.nextSeq;

        const createdBall = await tx.ball.create({
          data: {
            matchId: match.id,
            inningsId: innings.id,
            cycle: match.currentCycle,
            inningsNumber: activeInningsNumber,
            seq,
            overNumber: crease.overNumber,
            ballNumber: crease.ballNumber,
            legalBallIndex: nextLegalBallIndex,
            isLegal: outcome.isLegal,
            deliveryType: outcome.deliveryType,
            extraType: outcome.extraType,
            runsOffBat: outcome.runsOffBat,
            extras: outcome.extras,
            totalRuns: outcome.totalRuns,
            isWicket: outcome.isWicket,
            wicketType: outcome.wicketType,
            dismissedPlayerId: proposedBall.dismissedPlayerId,
            dismissedPlayerName: proposedBall.dismissedPlayerName,
            strikerId: crease.striker.id,
            strikerName: crease.striker.name,
            nonStrikerId: crease.nonStriker.id,
            nonStrikerName: crease.nonStriker.name,
            bowlerId: crease.bowler.id,
            bowlerName: crease.bowler.name,
            description,
            scoreSnapshot: {
              inningsNumber: scorecard.inningsNumber,
              battingTeam: battingTeam.name,
              battingTeamShort: battingTeam.shortName,
              bowlingTeam: bowlingTeam.name,
              bowlingTeamShort: bowlingTeam.shortName,
              runs: scorecard.runs,
              wickets: scorecard.wickets,
              legalBalls: scorecard.legalBalls,
              overs: scorecard.overs,
              runRate: scorecard.runRate,
              requiredRunRate: scorecard.requiredRunRate,
              target: scorecard.target,
              runsNeeded: scorecard.runsNeeded,
              ballsRemaining: scorecard.ballsRemaining,
              extras: scorecard.extras,
              currentOverNumber: scorecard.currentOverNumber,
              currentOverLegalBalls: scorecard.currentOverLegalBalls,
            } as unknown as Prisma.InputJsonValue,
          },
          include: { commentary: true },
        });

        await tx.innings.update({
          where: { id: innings.id },
          data: {
            runs: scorecard.runs,
            wickets: scorecard.wickets,
            legalBalls: scorecard.legalBalls,
            extras: scorecard.extras.total,
            wides: scorecard.extras.wides,
            noBalls: scorecard.extras.noBalls,
            byes: scorecard.extras.byes,
            legByes: scorecard.extras.legByes,
            status: isInningsComplete ? 'COMPLETED' : 'IN_PROGRESS',
            completedAt: isInningsComplete ? new Date() : null,
          },
        });

        if (isInningsComplete) {
          if (activeInningsNumber === 1) {
            const target = scorecard.runs + 1;
            await tx.innings.upsert({
              where: {
                matchId_cycle_number: { matchId: match.id, cycle: match.currentCycle, number: 2 },
              },
              update: { target, status: 'IN_PROGRESS', startedAt: new Date() },
              create: {
                matchId: match.id,
                cycle: match.currentCycle,
                number: 2,
                battingTeamId: match.teamBId,
                bowlingTeamId: match.teamAId,
                target,
                status: 'IN_PROGRESS',
                startedAt: new Date(),
              },
            });
            await tx.match.update({
              where: { id: match.id },
              data: { currentInningsNumber: 2, targetScore: target },
            });
          } else {
            // Match finished
            const target = innings.target ?? 0;
            let winnerTeamId: string | null = null;
            let resultText = 'Match tied';
            if (scorecard.runs >= target) {
              winnerTeamId = battingTeam.id;
              resultText = `${battingTeam.name} won by ${10 - scorecard.wickets} wicket${10 - scorecard.wickets === 1 ? '' : 's'}`;
            } else if (scorecard.runs < target - 1) {
              winnerTeamId = bowlingTeam.id;
              resultText = `${bowlingTeam.name} won by ${target - 1 - scorecard.runs} run${target - 1 - scorecard.runs === 1 ? '' : 's'}`;
            }
            await tx.match.update({
              where: { id: match.id },
              data: { status: 'COMPLETED', winnerTeamId, resultText, completedAt: new Date() },
            });
          }
        }

        return { createdBall, isOverComplete, isInningsComplete };
      });

      this.lastTickAt = new Date();
      this.totalSimulatedBalls += 1;

      // 1. Broadcast IMMEDIATELY after DB persistence — exact M3 contract payload!
      const serialized = serializeBallRecord(saved.createdBall);
      realtimeHub.publish({
        type: 'ball',
        seq: saved.createdBall.seq,
        matchId: match.id,
        ball: serialized,
        score: (saved.createdBall.scoreSnapshot ?? {}) as Record<string, unknown>,
      });

      // 2. Lock predictions for the over that just began & score if over/innings completed
      await lockOverPredictions({
        matchId: match.id,
        cycle: match.currentCycle,
        inningsNumber: activeInningsNumber,
        overNumber: crease.overNumber,
      });

      if (saved.isOverComplete || saved.isInningsComplete) {
        const overSummary = scorecard.recentOvers.find((o) => o.overNumber === crease.overNumber);
        const scoredCount = await scoreCompletedOverPredictions({
          matchId: match.id,
          cycle: match.currentCycle,
          inningsNumber: activeInningsNumber,
          overNumber: crease.overNumber,
          actualRuns: overSummary?.runs ?? 0,
        });
        if (scoredCount > 0) {
          realtimeHub.publish({
            type: 'leaderboard_update',
            matchId: match.id,
            data: { scoredOver: crease.overNumber, innings: activeInningsNumber, scoredCount },
          });
        }
      }

      // 3. Fire-and-forget async AI commentary (NEVER blocks live scoreboard!)
      void generateAndSaveCommentary(saved.createdBall.id, (commentaryEvent) => {
        realtimeHub.publish(commentaryEvent);
      }).catch((err) => {
        console.warn('[AI COMMENTARY] Async generation failed:', err instanceof Error ? err.message : err);
      });

      // 4. Good-to-have G2: generate AI innings summary when an innings ends
      if (saved.isInningsComplete) {
        void generateInningsSummary(match.id, match.currentCycle, activeInningsNumber)
          .then((summary) => {
            if (summary) {
              realtimeHub.publish({
                type: 'innings_summary',
                matchId: match.id,
                data: {
                  inningsNumber: summary.inningsNumber,
                  summary: summary.summary,
                  highlights: summary.highlights,
                  isFallback: summary.isFallback,
                  provider: summary.provider,
                },
              });
            }
          })
          .catch(() => {});

        if (activeInningsNumber === 2 && targetMatchId === this.matchId && this.running) {
          this.restartTimer = setTimeout(() => {
            this.restartTimer = null;
            if (this.running) {
              void this.startNewCycle(targetMatchId);
            }
          }, env.SIMULATOR_RESTART_DELAY_MS);
          this.restartTimer.unref?.();
        }
      }

      return serialized;
    } finally {
      this.stepping = false;
    }
  }
}

export const demoSimulator = new DemoSimulator();
