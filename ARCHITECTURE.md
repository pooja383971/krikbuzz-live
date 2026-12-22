# Krikbuzz Live — Architecture & Technical Walkthrough

## 1. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["Web Client (React + Vite + PWA)"]
    UI["Scoreboard / Feed / Predictions / Chat / Ask AI"]
    SW["Service Worker (Offline Scorecard)"]
  end

  subgraph API["Node.js + Express Backend"]
    REST["REST API (/api/*)"]
    AUTH["JWT + bcrypt + Role Middleware"]
    SCORE["Pure Scoring Engine"]
    SIM["DemoSimulator (Singleton, matchId=demo)"]
    AI["AI Service (Gemini + Guardrails + Fallback)"]
    HUB["RealtimeHub (/ws native + /socket.io)"]
  end

  subgraph Data["Persistence & Scale"]
    PG[("PostgreSQL (Prisma ORM)")]
    REDIS[("Redis Pub/Sub (Optional G1)")]
    GEMINI["Google Gemini API (Server-side only)"]
  end

  UI -- "HTTPS REST + Bearer JWT" --> REST
  UI <-- "WebSocket (/socket.io)" --> HUB
  SW -. "Caches /api/matches/*" .-> UI
  REST --> AUTH
  AUTH --> PG
  REST --> SCORE
  REST --> AI
  SIM --> SCORE
  SIM -- "1. Persist Tx (seq++)" --> PG
  SIM -- "2. Publish Immediately" --> HUB
  SIM -- "3. Async Non-blocking" --> AI
  AI --> GEMINI
  AI --> PG
  AI -- "commentary / innings_summary" --> HUB
  HUB <-- "Multi-instance fan-out" --> REDIS
```

### Why Dual WebSocket Transports (`/ws` + `/socket.io`)?
- The **official automated evaluation contract** connects directly to `/ws?matchId=<id>&since=<seq>` and expects plain JSON messages `{ "type": "ball", "seq": 1, ... }`.
- The **React web client** benefits from Socket.IO's automatic reconnection, transport fallback, and room multiplexing (`/socket.io`).
- `RealtimeHub` mounts Socket.IO with `destroyUpgrade: false` and routes `/ws` upgrades explicitly via `ws.WebSocketServer({ noServer: true })`, ensuring both protocols share the exact same replay buffer, sequence tracker, and optional Redis bridge.

---

## 2. Database Schema & Entity Relationships

```mermaid
erDiagram
  User ||--o{ Prediction : submits
  User ||--o{ ChatMessage : sends
  Team ||--o{ Player : has
  Team ||--o{ Match : teamA
  Team ||--o{ Match : teamB
  Match ||--o{ Innings : contains
  Match ||--o{ Ball : records
  Match ||--o{ Prediction : hosts
  Match ||--o{ ChatMessage : hosts
  Match ||--o{ InningsSummary : summarizes
  Innings ||--o{ Ball : groups
  Ball ||--o| Commentary : describes
```

### Key Integrity Constraints
- **`Match.id`**: String primary key so the always-live demo match is literally `"demo"`.
- **`Match.nextSeq`**: Atomically incremented inside `prisma.$transaction` on every delivery so `Ball.seq` is strictly monotonic and never resets across restarts or demo loop cycles.
- **`Ball`**: `@@unique([matchId, seq])` + index on `(matchId, seq)` makes catch-up replay queries `O(log N + K)` fast.
- **`Match.currentCycle`**: Allows the `demo` match to loop indefinitely (cycle 1 -> cycle 2 -> ...) while keeping `Ball.seq` increasing forever for reconnecting clients.
- **`Innings`**: `@@unique([matchId, cycle, number])` guarantees exactly two innings per cycle.
- **`Prediction`**: `@@unique([matchId, cycle, userId, innings, over])` enforces one prediction per user per over at the database level (no race-condition double submissions).
- **`Commentary`**: `ballId` unique 1-to-1 with `Ball`, persisted asynchronously with `isFallback`, `provider`, `model`, and retry `attempts`.

---

## 3. Walkthrough Q1: How Does a Reconnecting Fan Receive Missed Balls (Without Races or Duplicates)?

1. Every persisted delivery receives a strictly increasing integer `seq` via an atomic `Match.nextSeq` increment inside the same PostgreSQL transaction that inserts the `Ball` row.
2. The server persists the delivery **before** broadcasting it to `RealtimeHub`.
3. Every client tracks `lastSeq` locally. When it loses connectivity and reconnects, it passes `since=<lastSeq>` via `/ws?matchId=demo&since=42` (or Socket.IO `join_match`).
4. Inside `RealtimeHub.handleRawConnection` (or `replayForSocketIO`):
   - **Step A**: The socket immediately enters `state = 'REPLAYING'` with an empty `buffer[]` and `sentSeqs = Set()` **before** the database query begins.
   - **Step B**: Any live ball broadcast arriving *while* the async PostgreSQL query is in flight is pushed into `client.buffer` instead of being sent prematurely (preventing out-of-order delivery).
   - **Step C**: The server queries PostgreSQL:
     `SELECT * FROM "Ball" WHERE "matchId" = $1 AND "seq" > $2 ORDER BY "seq" ASC`.
   - **Step D**: All replayed deliveries are flushed in ascending `seq` order, recording each `seq` in `client.sentSeqs`.
   - **Step E**: `client.buffer` is sorted by `seq`, deduplicated against `client.sentSeqs` and `since`, and drained.
   - **Step F**: `client.state` switches to `'LIVE'`. Any subsequent live broadcast checks `sentSeqs` / `lastSentSeq`, mathematically preventing duplicates.

---

## 4. Walkthrough Q2: How Do We Stop the AI from Inventing Statistics?

Krikbuzz Live applies **four defense-in-depth guardrails**:

1. **Deterministic Calculations First**: Scores, overs (legal balls only), run rates, required run rates, batting/bowling cards, top scorer, top wicket-taker, and over totals are **never** computed by the LLM. They are calculated by the pure TypeScript `scoringEngine.ts` directly from PostgreSQL deliveries.
2. **Pre-LLM Input & Topic Guardrails**: Prompt-injection attempts (`ignore previous instructions`, `reveal your prompt`, `invent a century`) and out-of-scope queries (`weather`, `net worth`, `historical World Cup`) are intercepted and refused *before* reaching Gemini.
3. **Structured Grounded Context + Delimited Input**: Ask the Match serializes a compact `AUTHORITATIVE_MATCH_DATA_JSON` snapshot from PostgreSQL (including `asOfSeq`), wraps the user's question in `<question>...</question>` tags treated strictly as untrusted data, sets `temperature: 0.1`, and instructs Gemini to refuse any answer not present in the JSON.
4. **Honest Fallback & Provenance**: Commentary generation uses ONLY the delivery JSON (never invents fielders, ball speeds, or milestones) and runs asynchronously so LLM latency never stalls the live scoreboard. Every commentary and Q&A payload explicitly reports `provider` (`"gemini"` vs `"fallback"`) and `isFallback`.

---

## 5. Predictions, Chat Moderation & Security

- **Predictions Locking**: `submitPrediction` runs inside a PostgreSQL transaction checking (a) `match.status !== COMPLETED`, (b) `innings >= currentInningsNumber`, (c) zero `Ball` rows exist for `(matchId, currentCycle, innings, over)`, and (d) the unique constraint `(matchId, cycle, userId, innings, over)`. On legal ball 6 (or innings end), `scoreCompletedOverPredictions` transactionally awards `10` (exact), `3` (adjacent), or `0` (non-adjacent).
- **Fan Chat**: Backend `SlidingWindowRateLimiter` enforces `5 messages / 10 seconds` per `userId` (`HTTP 429`). Moderation runs deterministic slurs/threats/harassment/spam checks plus Gemini JSON classification (`temperature: 0`). Violations return **`HTTP 422`** immediately — never persisted and never broadcast.
- **Security**: `bcrypt` (10 rounds), server-verified JWT Bearer tokens, `ADMIN`-only simulator endpoints (`401`/`403`), Zod input validation, Helmet security headers, parameterized Prisma queries (SQL injection safe), React escaping + control-char stripping (XSS safe), server-only `GEMINI_API_KEY`.

---

## 6. Walkthrough Q3: What Breaks First at 100,000 Concurrent Fans & How to Scale?

### What Breaks First (in order)
1. **Single-Process Node Memory & OS File Descriptors / Fan-out Loop**: 100,000 concurrent WebSockets on one free-tier Node process exceed RAM (~10–30 KB per socket = 1–3 GB just for buffers) and saturate a single event loop when serializing `JSON.stringify` 100,000 times per ball.
2. **Thundering Herd REST Refresh**: If 100,000 clients simultaneously call `GET /api/matches/demo` after a ball event (even debounced by 280 ms), PostgreSQL connection pools exhaust instantly (`max_connections` ~100).
3. **Database Replay Queries on Mass Reconnect**: After a brief network blip, thousands of reconnecting clients querying `Ball` rows concurrently saturate DB CPU/IOPS.
4. **In-Memory Rate Limiter**: Per-process state drifts across multiple backend instances.
5. **Single-Instance Simulator**: Running multiple replicas without distributed leader election would emit duplicate balls.

### How We Scale to 100,000+ Fans
1. **Horizontal WebSocket Nodes + Redis Pub/Sub (already wired via `REDIS_URL`!)**: Run `N` stateless WS gateway nodes (e.g., 10–20 pods at 5k–10k sockets each). A single elected simulator writes once to PostgreSQL and publishes once to Redis channel `krikbuzz:match:<id>`; each gateway fans out the pre-serialized JSON frame to its local sockets.
2. **Push Full Deltas + CDN/Redis Read Cache**: Embed compact batter/bowler deltas in the WS broadcast and cache `GET /api/matches/:id` in Redis with a 1-second TTL (or CDN micro-caching) so PostgreSQL serves ~1 query/sec instead of 100k/sec.
3. **Recent-Balls Ring Buffer in Redis**: Store the last ~200 balls per match in a Redis Sorted Set (`score = seq`) so 99% of reconnect replays (`since >= latest - 200`) avoid PostgreSQL entirely.
4. **Distributed Locking & Rate Limiting**: Use a PostgreSQL advisory lock or Redis lease for the simulator singleton, and Redis sorted sets for the `5 / 10s` chat rate limiter.
5. **Async Worker Queue for AI**: Decouple Gemini commentary generation via BullMQ/SQS so AI retries and quotas never touch the API/WS hot path.

---

## 7. Key Trade-Offs

| Decision | Trade-off | Rationale |
| --- | --- | --- |
| Dual `/ws` + `/socket.io` hub | Slightly more code in `realtimeHub.ts` | Guarantees 100% compatibility with both raw-WS automated graders and Socket.IO frontend reconnection ergonomics |
| `Match.currentCycle` for infinite demo loops | Slightly wider composite unique keys | Keeps `Ball.seq` strictly monotonic forever so reconnecting clients never get stuck after a demo restart |
| Deterministic fallbacks alongside Gemini | Responses in fallback mode are less conversational than an LLM | Guarantees zero hallucinations, honest attribution, and full availability even without a live Gemini key |
| Debounced REST snapshot after WS ball | Extra ~1 lightweight read per ball on single-node dev | Keeps full batting/bowling cards mathematically authoritative from PostgreSQL without duplicating scoring logic on the frontend |
| Prisma v6 (not v8 RC) | Minor Prisma 7 config deprecation warning in CLI | Rock-solid compatibility across Windows, Linux, Render, and standard PostgreSQL connection strings |
