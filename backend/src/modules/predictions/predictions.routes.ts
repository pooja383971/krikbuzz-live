import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import {
  createPredictionSchema,
  getMatchLeaderboard,
  getUserMatchPredictions,
  submitPrediction,
} from './predictions.service';

export const predictionsRouter = Router({ mergeParams: true });

predictionsRouter.post('/:id/predictions', requireAuth, validateBody(createPredictionSchema), async (req, res, next) => {
  try {
    const prediction = await submitPrediction(req.params.id, req.user!.id, req.body);
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/:id/predictions/me', requireAuth, async (req, res, next) => {
  try {
    const predictions = await getUserMatchPredictions(req.params.id, req.user!.id);
    res.status(200).json({ predictions });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const leaderboard = await getMatchLeaderboard(req.params.id);
    res.status(200).json({ matchId: req.params.id, leaderboard });
  } catch (err) {
    next(err);
  }
});
