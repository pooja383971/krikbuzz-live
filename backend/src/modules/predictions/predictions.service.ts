import { z } from 'zod';
import { prisma } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { scorePrediction, type PredictionBucket } from '../scoring/scoringEngine';

export const createPredictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(50),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export type CreatePredictionInput = z.infer<typeof createPredictionSchema>;

/**
 * Checks whether an over is locked (started or completed) and rejects predictions accordingly.
 * Prediction locking rule (M4):
 *  - Before the first delivery of over K in innings I is persisted, over K is OPEN.
 *  - As soon as ANY delivery of over K in innings I exists, or the match has moved past innings I / over K, over K is LOCKED.
 */
export async function submitPrediction(matchId: string, userId: string, input: CreatePredictionInput) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  if (match.status === 'COMPLETED') {
    throw new AppError(409, 'Predictions are closed because this match has completed.', 'MATCH_COMPLETED');
  }

  if (input.over > match.oversPerInnings) {
    throw new AppError(
      400,
      `Over must be between 1 and ${match.oversPerInnings} for this match.`,
      'INVALID_OVER',
    );
  }

  if (input.innings < match.currentInningsNumber) {
    throw new AppError(409, `Innings ${input.innings} has already finished and is locked.`, 'OVER_LOCKED');
  }

  // Enforce atomic lock & duplicate check inside a transaction
  return prisma.$transaction(async (tx) => {
    const existingBall = await tx.ball.findFirst({
      where: {
        matchId: match.id,
        cycle: match.currentCycle,
        inningsNumber: input.innings,
        overNumber: input.over,
      },
      select: { id: true },
    });

    if (existingBall) {
      throw new AppError(
        409,
        `Over ${input.over} of innings ${input.innings} has already started and predictions are locked.`,
        'OVER_LOCKED',
      );
    }

    const existingInnings = await tx.innings.findUnique({
      where: {
        matchId_cycle_number: { matchId: match.id, cycle: match.currentCycle, number: input.innings },
      },
      select: { status: true, legalBalls: true },
    });

    if (existingInnings && (existingInnings.status === 'COMPLETED' || existingInnings.legalBalls >= input.over * 6)) {
      throw new AppError(
        409,
        `Over ${input.over} of innings ${input.innings} is already locked.`,
        'OVER_LOCKED',
      );
    }

    const duplicate = await tx.prediction.findUnique({
      where: {
        matchId_cycle_userId_innings_over: {
          matchId: match.id,
          cycle: match.currentCycle,
          userId,
          innings: input.innings,
          over: input.over,
        },
      },
    });

    if (duplicate) {
      throw new AppError(
        409,
        `You have already submitted a prediction for innings ${input.innings}, over ${input.over}.`,
        'DUPLICATE_PREDICTION',
      );
    }

    const created = await tx.prediction.create({
      data: {
        matchId: match.id,
        cycle: match.currentCycle,
        userId,
        innings: input.innings,
        over: input.over,
        bucket: input.bucket,
        status: 'PENDING',
      },
    });

    return created;
  });
}

/**
 * Scores all PENDING predictions for a completed over inside a single DB transaction.
 * Called automatically when the 6th legal delivery of an over completes (or an innings ends early via all-out).
 */
export async function scoreCompletedOverPredictions(params: {
  matchId: string;
  cycle: number;
  inningsNumber: number;
  overNumber: number;
  actualRuns: number;
}): Promise<number> {
  const { matchId, cycle, inningsNumber, overNumber, actualRuns } = params;

  return prisma.$transaction(async (tx) => {
    const pending = await tx.prediction.findMany({
      where: {
        matchId,
        cycle,
        innings: inningsNumber,
        over: overNumber,
        status: 'PENDING',
      },
    });

    if (pending.length === 0) return 0;

    const now = new Date();
    for (const pred of pending) {
      const result = scorePrediction(pred.bucket as PredictionBucket, actualRuns);
      await tx.prediction.update({
        where: { id: pred.id },
        data: {
          status: 'SCORED',
          actualRuns,
          actualBucket: result.actualBucket,
          points: result.points,
          isExact: result.isExact,
          lockedAt: pred.lockedAt ?? now,
          scoredAt: now,
        },
      });
    }

    return pending.length;
  });
}

/**
 * Marks predictions for an over as locked as soon as the first ball of that over is bowled.
 */
export async function lockOverPredictions(params: {
  matchId: string;
  cycle: number;
  inningsNumber: number;
  overNumber: number;
}): Promise<void> {
  await prisma.prediction.updateMany({
    where: {
      matchId: params.matchId,
      cycle: params.cycle,
      innings: params.inningsNumber,
      over: params.overNumber,
      lockedAt: null,
    },
    data: { lockedAt: new Date() },
  });
}

export async function getUserMatchPredictions(matchId: string, userId: string) {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true, currentCycle: true } });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  return prisma.prediction.findMany({
    where: { matchId: match.id, cycle: match.currentCycle, userId },
    orderBy: [{ innings: 'asc' }, { over: 'asc' }],
  });
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  name: string;
  totalPoints: number;
  correctPredictions: number;
  adjacentPredictions: number;
  totalPredictions: number;
  scoredPredictions: number;
}

/**
 * Computes the live leaderboard across all predictions persisted for the match
 * (current + historical cycles so points earned during continuous demo play stay rewarding).
 */
export async function getMatchLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
  if (!match) {
    throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
  }

  const predictions = await prisma.prediction.findMany({
    where: { matchId: match.id },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  const byUser = new Map<string, Omit<LeaderboardEntry, 'rank'>>();

  for (const pred of predictions) {
    let entry = byUser.get(pred.userId);
    if (!entry) {
      entry = {
        userId: pred.user.id,
        username: pred.user.name,
        name: pred.user.name,
        totalPoints: 0,
        correctPredictions: 0,
        adjacentPredictions: 0,
        totalPredictions: 0,
        scoredPredictions: 0,
      };
      byUser.set(pred.userId, entry);
    }

    entry.totalPredictions += 1;
    if (pred.status === 'SCORED') {
      entry.scoredPredictions += 1;
      entry.totalPoints += pred.points;
      if (pred.isExact) entry.correctPredictions += 1;
      else if (pred.points === 3) entry.adjacentPredictions += 1;
    }
  }

  const sorted = Array.from(byUser.values()).sort(
    (a, b) =>
      b.totalPoints - a.totalPoints ||
      b.correctPredictions - a.correctPredictions ||
      a.username.localeCompare(b.username),
  );

  let currentRank = 0;
  let lastPoints = -1;
  let lastCorrect = -1;

  return sorted.map((entry, idx) => {
    if (entry.totalPoints !== lastPoints || entry.correctPredictions !== lastCorrect) {
      currentRank = idx + 1;
      lastPoints = entry.totalPoints;
      lastCorrect = entry.correctPredictions;
    }
    return {
      rank: currentRank,
      ...entry,
    };
  });
}
