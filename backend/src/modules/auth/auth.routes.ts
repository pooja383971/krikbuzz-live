import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { loginSchema, signupSchema } from './auth.schemas';
import { getUserProfile, loginUser, signupUser } from './auth.service';

export const authRouter = Router();

authRouter.post('/signup', validateBody(signupSchema), async (req, res, next) => {
  try {
    const result = await signupUser(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await loginUser(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  // Stateless JWT logout; client clears token. Returns clean confirmation.
  res.status(200).json({ message: 'Logged out successfully.' });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user!.id);
    res.status(200).json({ user: profile });
  } catch (err) {
    next(err);
  }
});
