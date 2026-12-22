import http from 'node:http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './db/prisma';
import { realtimeHub } from './modules/realtime/realtimeHub';
import { demoSimulator } from './modules/simulator/demoSimulator';
import { runSeed } from '../prisma/seed';

async function bootstrap() {
  // 1. Verify database connection
  await prisma.$connect();
  console.log('[DB] Connected to PostgreSQL.');

  // 2. Ensure required demo match and seed accounts exist (idempotent)
  try {
    await runSeed();
  } catch (err) {
    console.warn('[SEED] Startup seed check warning:', err instanceof Error ? err.message : err);
  }

  // 3. Start HTTP server + unified WebSocket hub (/ws and /socket.io)
  const app = createApp();
  const server = http.createServer(app);
  realtimeHub.attach(server);

  await new Promise<void>((resolve) => {
    server.listen(env.PORT, '0.0.0.0', () => {
      console.log(`[SERVER] Krikbuzz Live API listening on http://localhost:${env.PORT}`);
      console.log(`[WS] Native WebSocket contract ready at ws://localhost:${env.PORT}/ws?matchId=demo&since=0`);
      console.log(`[SOCKET.IO] Ready at http://localhost:${env.PORT}/socket.io`);
      resolve();
    });
  });

  // 4. Start always-live demo simulator (id: "demo", singleton protected)
  if (env.SIMULATOR_ENABLED) {
    demoSimulator.start();
  }

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    console.log(`[SERVER] Received ${signal}, shutting down gracefully...`);
    demoSimulator.stop();
    await realtimeHub.close();
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[FATAL] Failed to start Krikbuzz Live server:', err);
  process.exit(1);
});
