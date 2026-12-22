import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { getMatchChatHistory, postChatSchema, postMatchChatMessage } from './chat.service';

export const chatRouter = Router({ mergeParams: true });

chatRouter.get('/:id/chat', async (req, res, next) => {
  try {
    const limitRaw = Number(req.query.limit ?? 80);
    const messages = await getMatchChatHistory(
      req.params.id,
      Number.isFinite(limitRaw) ? limitRaw : 80,
    );
    res.status(200).json({ matchId: req.params.id, messages });
  } catch (err) {
    next(err);
  }
});

chatRouter.post('/:id/chat', requireAuth, validateBody(postChatSchema), async (req, res, next) => {
  try {
    const message = await postMatchChatMessage({
      matchId: req.params.id,
      user: { id: req.user!.id, name: req.user!.name },
      input: req.body,
    });
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});
