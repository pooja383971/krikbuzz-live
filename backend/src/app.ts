import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { matchesRouter } from './modules/matches/matches.routes';
import { predictionsRouter } from './modules/predictions/predictions.routes';
import { chatRouter } from './modules/chat/chat.routes';
import { getAiStatus } from './modules/ai/ai.service';
import { realtimeHub } from './modules/realtime/realtimeHub';
import { demoSimulator } from './modules/simulator/demoSimulator';
import { prisma } from './db/prisma';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        // Allow localhost & Vercel preview deployments cleanly during demo/evaluation
        if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || origin.endsWith('.vercel.app')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  app.use(express.json({ limit: '256kb' }));

  // Exact required health contract: GET /api/health -> { "status": "ok" }
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Rich diagnostic status endpoint for admin/monitoring dashboards
  app.get('/api/status', async (_req, res) => {
    let dbOk = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
      simulator: demoSimulator.getStatus(),
      realtime: realtimeHub.getStatus(),
      ai: getAiStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  // Core API routers preserving every official contract path exactly
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches', predictionsRouter);
  app.use('/api/matches', chatRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
