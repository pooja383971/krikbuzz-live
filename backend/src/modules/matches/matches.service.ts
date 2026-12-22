import { prisma } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { getAiStatus } from '../ai/ai.service';
import { realtimeHub, serializeBallRecord } from '../realtime/realtimeHub';
import { computeInningsScorecard, deriveNextCreaseState, type ScoringBallInput } from '../scoring/scoringEngine';
import { demoSimulator } from '../simulator/demoSimulator';

function toScoringBall(b: {
  seq: number;
  inningsNumber: number;
  overNumber: number;
  ballNumber: number;
  isLegal: boolean;
  deliveryType: ScoringBallInput['deliveryType'];
  extraType: ScoringBallInput['extraType'];
  runsOffBat: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayerId: string | null;
  dismissedPlayerName: string | null;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
}): ScoringBallInput {
  return {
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
  };
}

export async function listMatches() {
  const matches = await prisma.match.findMany({
    include: {
      teamA: true,
      teamB: true,
      innings: {
        orderBy: { number: 'asc' },
      },
    },
    orderBy: [{ isFeatured: 'desc' }, { status: 'asc' }, { updatedAt: 'desc' }],
  });

  return matches.map((m) => {
    const currentCycleInnings = m.innings.filter((i) => i.cycle === m.currentCycle);
    const activeInn =
      currentCycleInnings.find((i) => i.number === m.currentInningsNumber) ??
      currentCycleInnings[0];
    const inn1 = currentCycleInnings.find((i) => i.number === 1);
    const inn2 = currentCycleInnings.find((i) => i.number === 2);

    const legalBalls = activeInn?.legalBalls ?? 0;
    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
    const runRate = legalBalls > 0 ? Number((((activeInn?.runs ?? 0) * 6) / legalBalls).toFixed(2)) : 0;

    return {
      id: m.id,
      title: m.title,
      subtitle: m.subtitle,
      venue: m.venue,
      format: m.format,
      oversPerInnings: m.oversPerInnings,
      status: m.status,
      isFeatured: m.isFeatured,
      simulatorEnabled: m.simulatorEnabled,
      currentCycle: m.currentCycle,
      currentInningsNumber: m.currentInningsNumber,
      lastSeq: m.nextSeq,
      targetScore: m.targetScore,
      resultText: m.resultText,
      teamA: {
        id: m.teamA.id,
        name: m.teamA.name,
        shortName: m.teamA.shortName,
        primaryColor: m.teamA.primaryColor,
        secondaryColor: m.teamA.secondaryColor,
      },
      teamB: {
        id: m.teamB.id,
        name: m.teamB.name,
        shortName: m.teamB.shortName,
        primaryColor: m.teamB.primaryColor,
        secondaryColor: m.teamB.secondaryColor,
      },
      score: activeInn
        ? {
            inningsNumber: activeInn.number,
            runs: activeInn.runs,
            wickets: activeInn.wickets,
            legalBalls: activeInn.legalBalls,
            overs,
            runRate,
            battingTeamId: activeInn.battingTeamId,
            battingTeam: activeInn.battingTeamId === m.teamAId ? m.teamA.name : m.teamB.name,
            battingTeamShort: activeInn.battingTeamId === m.teamAId ? m.teamA.shortName : m.teamB.shortName,
          }
        : null,
      inningsSummary: currentCycleInnings.map((i) => ({
        number: i.number,
        battingTeamShort: i.battingTeamId === m.teamAId ? m.teamA.shortName : m.teamB.shortName,
        runs: i.runs,
        wickets: i.wickets,
        overs: `${Math.floor(i.legalBalls / 6)}.${i.legalBalls % 6}`,
        status: i.status,
      })),
      firstInningsScore: inn1 ? `${inn1.runs}/${inn1.wickets}` : null,
      secondInningsScore: inn2 && inn2.legalBalls > 0 ? `${inn2.runs}/${inn2.wickets}` : null,
      startedAt: m.startedAt?.toISOString() ?? null,
    };
  });
}

export async function getMatchDetail(matchId: string) {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      teamA: { include: { players: { orderBy: { battingOrder: 'asc' } } } },
      teamB: { include: { players: { orderBy: { battingOrder: 'asc' } } } },
    },
  });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  const inningsRows = await prisma.innings.findMany({
    where: { matchId: match.id, cycle: match.currentCycle },
    orderBy: { number: 'asc' },
  });

  const cycleBalls = await prisma.ball.findMany({
    where: { matchId: match.id, cycle: match.currentCycle },
    include: { commentary: true },
    orderBy: { seq: 'asc' },
  });

  const summaries = await prisma.inningsSummary.findMany({
    where: { matchId: match.id, cycle: match.currentCycle },
    orderBy: { inningsNumber: 'asc' },
  });

  const inningsCards = inningsRows.map((inn) => {
    const innBalls = cycleBalls.filter((b) => b.inningsNumber === inn.number);
    const battingTeam = inn.battingTeamId === match.teamAId ? match.teamA : match.teamB;
    const bowlingTeam = inn.bowlingTeamId === match.teamAId ? match.teamA : match.teamB;
    const scoringBalls = innBalls.map(toScoringBall);
    const nextCrease = deriveNextCreaseState(scoringBalls, battingTeam.players, bowlingTeam.players);
    const card = computeInningsScorecard({
      inningsNumber: inn.number,
      balls: scoringBalls,
      oversPerInnings: match.oversPerInnings,
      target: inn.target,
      activeStrikerId: inn.status === 'IN_PROGRESS' ? nextCrease.striker.id : null,
      activeNonStrikerId: inn.status === 'IN_PROGRESS' ? nextCrease.nonStriker.id : null,
      activeBowlerId: inn.status === 'IN_PROGRESS' ? nextCrease.bowler.id : null,
    });

    // Determine next over that is OPEN for predictions
    const startedOvers = new Set(innBalls.map((b) => b.overNumber));
    let nextOpenOver = Math.floor(card.legalBalls / 6) + 1;
    while (startedOvers.has(nextOpenOver)) {
      nextOpenOver += 1;
    }

    return {
      ...card,
      status: inn.status,
      battingTeam: { id: battingTeam.id, name: battingTeam.name, shortName: battingTeam.shortName },
      bowlingTeam: { id: bowlingTeam.id, name: bowlingTeam.name, shortName: bowlingTeam.shortName },
      nextOpenPredictionOver:
        inn.status !== 'COMPLETED' && nextOpenOver <= match.oversPerInnings ? nextOpenOver : null,
    };
  });

  const activeInnings =
    inningsCards.find((i) => i.inningsNumber === match.currentInningsNumber) ?? inningsCards[0] ?? null;

  const recentBalls = cycleBalls
    .slice(-30)
    .reverse()
    .map((b) => serializeBallRecord(b));

  return {
    match: {
      id: match.id,
      title: match.title,
      subtitle: match.subtitle,
      venue: match.venue,
      format: match.format,
      oversPerInnings: match.oversPerInnings,
      status: match.status,
      currentCycle: match.currentCycle,
      currentInningsNumber: match.currentInningsNumber,
      lastSeq: match.nextSeq,
      targetScore: match.targetScore,
      resultText: match.resultText,
      tossWinnerId: match.tossWinnerId,
      tossDecision: match.tossDecision,
      teamA: match.teamA,
      teamB: match.teamB,
      startedAt: match.startedAt?.toISOString() ?? null,
    },
    activeInnings,
    innings: inningsCards,
    recentBalls,
    inningsSummaries: summaries.map((s) => ({
      inningsNumber: s.inningsNumber,
      summary: s.summary,
      highlights: s.highlights,
      isFallback: s.isFallback,
      provider: s.provider,
      model: s.model,
      createdAt: s.createdAt.toISOString(),
    })),
    simulator: demoSimulator.getStatus(),
    realtime: realtimeHub.getStatus(),
    ai: getAiStatus(),
  };
}

export async function getBallsSince(matchId: string, since: number) {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  const safeSince = Number.isFinite(since) && since >= 0 ? Math.floor(since) : 0;
  const rows = await prisma.ball.findMany({
    where: { matchId: match.id, seq: { gt: safeSince } },
    include: { commentary: true },
    orderBy: { seq: 'asc' },
  });

  return rows.map((row) => serializeBallRecord(row));
}
