import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAdmin, requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError } from '../../lib/errors';
import { SlidingWindowRateLimiter } from '../../lib/rateLimiter';
import { askTheMatch, generateAndSaveCommentary } from '../ai/ai.service';
import { realtimeHub } from '../realtime/realtimeHub';
import { demoSimulator } from '../simulator/demoSimulator';
import { getBallsSince, getMatchDetail, listMatches } from './matches.service';

export const matchesRouter = Router();

const askLimiter = new SlidingWindowRateLimiter(20, 60_000);

const askSchema = z.object({
  question: z.string().trim().min(2, 'Question must be at least 2 characters.').max(400),
});

const simulateSchema = z
  .object({
    action: z.enum(['step', 'start', 'stop', 'reset']).optional().default('step'),
    deliveryType: z
      .enum(['DOT', 'SINGLE', 'TWO', 'THREE', 'FOUR', 'SIX', 'WICKET', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE'])
      .optional(),
  })
  .optional()
  .default({ action: 'step' });

// GET /api/matches
matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await listMatches();
    res.status(200).json({ matches });
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id
matchesRouter.get('/:id', async (req, res, next) => {
  try {
    const detail = await getMatchDetail(req.params.id);
    res.status(200).json(detail);
  } catch (err) {
    next(err);
  }
});

// GET /api/matches/:id/balls?since=<seq>
matchesRouter.get('/:id/balls', async (req, res, next) => {
  try {
    const rawSince = req.query.since !== undefined ? Number(req.query.since) : 0;
    const balls = await getBallsSince(req.params.id, rawSince);
    res.status(200).json({ balls });
  } catch (err) {
    next(err);
  }
});

// POST /api/matches/:id/ask
matchesRouter.post('/:id/ask', optionalAuth, validateBody(askSchema), async (req, res, next) => {
  try {
    const rateKey = req.user?.id ?? req.ip ?? 'anon';
    const rate = askLimiter.consume(rateKey);
    if (!rate.allowed) {
      throw new AppError(429, 'Too many Ask the Match requests. Please slow down.', 'RATE_LIMITED');
    }
    const result = await askTheMatch(req.params.id, req.body.question);
    if (!result) {
      throw new AppError(404, `Match "${req.params.id}" not found.`, 'MATCH_NOT_FOUND');
    }
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/matches/:id/simulate (ADMIN ONLY)
matchesRouter.post('/:id/simulate', requireAuth, requireAdmin, validateBody(simulateSchema), async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const { action, deliveryType } = req.body;

    if (action === 'start') {
      demoSimulator.start();
      res.status(200).json({ status: 'started', simulator: demoSimulator.getStatus() });
      return;
    }

    if (action === 'stop') {
      demoSimulator.stop();
      res.status(200).json({ status: 'stopped', simulator: demoSimulator.getStatus() });
      return;
    }

    if (action === 'reset') {
      const updated = await demoSimulator.startNewCycle(matchId);
      if (!updated) {
        throw new AppError(404, `Match "${matchId}" not found.`, 'MATCH_NOT_FOUND');
      }
      res.status(200).json({
        status: 'reset',
        cycle: updated.currentCycle,
        simulator: demoSimulator.getStatus(),
      });
      return;
    }

    const ball = await demoSimulator.stepOnce({ matchId, deliveryType });
    if (!ball) {
      throw new AppError(409, 'Could not simulate delivery (match missing, completed, or busy).', 'SIMULATE_SKIPPED');
    }
    res.status(200).json({
      status: 'simulated',
      ball,
      simulator: demoSimulator.getStatus(),
    });
  } catch (err) {
    next(err);
  }
});

// Retry commentary generation independently for a delivery
matchesRouter.post('/:id/balls/:ballId/commentary', requireAuth, async (req, res, next) => {
  try {
    const commentary = await generateAndSaveCommentary(req.params.ballId, (event) => {
      realtimeHub.publish(event);
    });
    if (!commentary) {
      throw new AppError(404, 'Delivery not found.', 'NOT_FOUND');
    }
    res.status(200).json({ commentary });
  } catch (err) {
    next(err);
  }
});
