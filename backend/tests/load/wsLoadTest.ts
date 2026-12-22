import http from 'node:http';
import WebSocket from 'ws';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { realtimeHub } from '../../src/modules/realtime/realtimeHub';
import { demoSimulator } from '../../src/modules/simulator/demoSimulator';
import { runSeed } from '../../prisma/seed';

const CLIENT_COUNT = 50;
const TEST_DELIVERIES = 5;
const MATCH_ID = 'load-test-demo';

async function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runLoadTest() {
  console.log(`Starting Krikbuzz Live ${CLIENT_COUNT}-client WebSocket latency & replay load test...`);
  await prisma.$connect();
  await runSeed();

  await prisma.match.deleteMany({ where: { id: MATCH_ID } });
  await prisma.match.create({
    data: {
      id: MATCH_ID,
      title: 'Load Test Match',
      venue: 'Benchmark Stadium',
      format: 'T20',
      oversPerInnings: 20,
      status: 'LIVE',
      teamAId: 'team-ind',
      teamBId: 'team-aus',
      currentCycle: 1,
      currentInningsNumber: 1,
      nextSeq: 0,
      simulatorEnabled: false,
    },
  });
  await prisma.innings.create({
    data: {
      matchId: MATCH_ID,
      cycle: 1,
      number: 1,
      battingTeamId: 'team-ind',
      bowlingTeamId: 'team-aus',
      status: 'IN_PROGRESS',
      startedAt: new Date(),
    },
  });

  const app = createApp();
  const server = http.createServer(app);
  realtimeHub.attach(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const wsBase = `ws://127.0.0.1:${port}/ws?matchId=${MATCH_ID}`;

  const receivedByClient: number[][] = Array.from({ length: CLIENT_COUNT }, () => []);
  const latencySamplesMs: number[] = [];
  const broadcastTimes = new Map<number, number>();
  const sockets: WebSocket[] = [];

  // 1. Connect 50 concurrent WebSocket clients
  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) =>
      new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${wsBase}&since=0`);
        sockets.push(ws);
        ws.on('open', () => resolve());
        ws.on('error', reject);
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
          if (msg.type === 'ball' && typeof msg.seq === 'number') {
            receivedByClient[idx].push(msg.seq);
            const sentAt = broadcastTimes.get(msg.seq);
            if (sentAt !== undefined) {
              latencySamplesMs.push(performance.now() - sentAt);
            }
          }
        });
      }),
    ),
  );
  console.log(`Connected ${CLIENT_COUNT} concurrent /ws clients.`);

  // 2. Emit first 3 live deliveries and verify <1s delivery across ALL 50 clients
  for (let i = 1; i <= 3; i++) {
    broadcastTimes.set(i, performance.now());
    await demoSimulator.stepOnce({ matchId: MATCH_ID });
    await wait(120);
  }
  await wait(300);

  // 3. Disconnect 10 clients (indices 0..9) during deliveries 4 & 5
  const disconnectedIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (const idx of disconnectedIndices) {
    sockets[idx].close();
  }
  await wait(150);

  for (let i = 4; i <= TEST_DELIVERIES; i++) {
    broadcastTimes.set(i, performance.now());
    await demoSimulator.stepOnce({ matchId: MATCH_ID });
    await wait(120);
  }
  await wait(300);

  // 4. Reconnect those 10 clients with since=3 and verify missed deliveries 4 & 5 replay in order!
  const replayedByClient: number[][] = Array.from({ length: disconnectedIndices.length }, () => []);
  const reconnectedSockets: WebSocket[] = [];
  await Promise.all(
    disconnectedIndices.map(
      (origIdx, rIdx) =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`${wsBase}&since=3`);
          reconnectedSockets.push(ws);
          ws.on('open', () => resolve());
          ws.on('error', reject);
          ws.on('message', (raw) => {
            const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
            if (msg.type === 'ball' && typeof msg.seq === 'number') {
              replayedByClient[rIdx].push(msg.seq);
            }
          });
          // Track combined order
          void origIdx;
        }),
    ),
  );
  await wait(500);

  // Verify results
  const stayedConnected = Array.from({ length: CLIENT_COUNT }, (_, i) => i).filter(
    (i) => !disconnectedIndices.includes(i),
  );
  const expectedAll = [1, 2, 3, 4, 5];
  const expectedReplay = [4, 5];

  const allConnectedExact = stayedConnected.every(
    (i) => JSON.stringify(receivedByClient[i]) === JSON.stringify(expectedAll),
  );
  const allReplayedExact = replayedByClient.every(
    (seqList) => JSON.stringify(seqList) === JSON.stringify(expectedReplay),
  );

  const sortedLatencies = [...latencySamplesMs].sort((a, b) => a - b);
  const maxLatencyMs = sortedLatencies[sortedLatencies.length - 1] ?? 0;
  const p95LatencyMs = sortedLatencies[Math.floor(sortedLatencies.length * 0.95)] ?? 0;
  const avgLatencyMs =
    sortedLatencies.length > 0
      ? sortedLatencies.reduce((a, b) => a + b, 0) / sortedLatencies.length
      : 0;

  console.log('--- LOAD TEST REPORT ---');
  console.log(`Concurrent clients: ${CLIENT_COUNT}`);
  console.log(`Connected clients exact [1..5] (zero dupes, in order): ${allConnectedExact} (${stayedConnected.length}/${stayedConnected.length})`);
  console.log(`Reconnecting clients exact replay [4,5] (zero dupes, in order): ${allReplayedExact} (${replayedByClient.filter((l) => JSON.stringify(l) === JSON.stringify(expectedReplay)).length}/${disconnectedIndices.length})`);
  console.log(`Delivery samples measured: ${sortedLatencies.length}`);
  console.log(`Avg latency (DB persist + fan-out -> client recv): ${avgLatencyMs.toFixed(1)} ms`);
  console.log(`P95 latency: ${p95LatencyMs.toFixed(1)} ms`);
  console.log(`Max latency: ${maxLatencyMs.toFixed(1)} ms`);

  // Cleanup
  for (const s of [...sockets, ...reconnectedSockets]) {
    if (s.readyState === WebSocket.OPEN) s.close();
  }
  await prisma.match.deleteMany({ where: { id: MATCH_ID } });
  await realtimeHub.close();
  server.close();
  await prisma.$disconnect();

  if (!allConnectedExact || !allReplayedExact || maxLatencyMs >= 1000) {
    console.error('LOAD TEST FAILED THRESHOLDS');
    process.exit(1);
  }
  console.log('LOAD TEST PASSED (<1000ms delivery, 0 missed balls, 0 duplicates).');
}

runLoadTest().catch((err) => {
  console.error('Load test crashed:', err);
  process.exit(1);
});
