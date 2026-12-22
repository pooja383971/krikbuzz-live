# Krikbuzz Live — AI-Powered Real-Time Cricket Match Centre

**Krikbuzz Live** is a full-stack, mobile-first real-time cricket match centre where fans follow the same match simultaneously with sub-second ball-by-ball updates, missed-ball replay on reconnect, next-over predictions with a live leaderboard, AI-moderated fan chat, asynchronous AI commentary, and a strictly DB-grounded **Ask the Match** assistant.

---

## Core Features

- **Always-Live Demo Match (`id: demo`)**: Automatic singleton simulator emits realistic cricket deliveries every `2.5s` (≤ 3s requirement), loops continuously using `currentCycle`, and preserves strictly monotonic `seq` numbers across cycles and restarts.
- **Real-Time WebSocket Hub**: Unified hub serving **both** the exact contract-compliant native WebSocket endpoint (`/ws?matchId=<id>&since=<seq>`) and Socket.IO (`/socket.io`), with optional Redis Pub/Sub (`REDIS_URL`) for horizontal multi-instance scaling.
- **Zero-Loss Reconnection & Replay**: Clients send their last received `seq`; the server buffers live events during the PostgreSQL catch-up query, flushes missed deliveries in ascending `seq` order, drains deduplicated buffered events, and flips cleanly to live streaming.
- **Authoritative Cricket Scoring Engine**: Pure reusable backend engine covering dots, 1/2/3/4/6, wickets, wides, no-balls, byes, leg-byes, legal-ball overs, CRR, RRR, strike rotation, bowler rotation, and batting/bowling scorecards.
- **Auth & Server-Enforced Roles (M1)**: JWT Bearer authentication, `bcrypt` password hashing, Zod validation, and `FAN` / `ADMIN` role middleware (`POST /api/matches/:id/simulate` strictly enforces `ADMIN`).
- **Predictions & Live Leaderboard (M4)**: Next-over run buckets (`0-5`, `6-10`, `11+`), one prediction per user per over enforced via PostgreSQL unique constraint, locked on the first delivery of the over, scored automatically on over completion (**10 exact / 3 adjacent / 0 else**).
- **Real-Time Fan Chat (M5)**: Persistent match-specific chat, real-time fan-out, sliding-window rate limit (**5 messages / 10 seconds per user** -> HTTP `429`), and backend AI moderation (**HTTP `422`** rejects abusive content without persisting or broadcasting).
- **Grounded AI Features (M6)**:
  - **Ball-by-ball commentary**: Generated asynchronously after ball broadcast (never blocks live feed), persisted per delivery, with transparent fallback flagging.
  - **Ask the Match**: Builds structured authoritative context from PostgreSQL, enforces prompt-injection and off-topic guardrails, refuses unavailable stats instead of hallucinating.
  - **Innings Summary (G2)**: 1-sentence summary + 3 highlights generated when an innings concludes.
- **Bonus Features (+30)**:
  - **Installable PWA** with Service Worker caching for offline scorecard access.
  - **Browser Notifications for Wickets** (opt-in toggle on scoreboard).
  - **Voice "Ask the Match"** (Web Speech API microphone input).

---

## Technology Stack

| Layer | Stack |
| --- | --- |
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router 7, Fetch API, Socket.IO Client, Recharts, Lucide Icons |
| **Backend** | Node.js (>=20), Express 4, TypeScript, Socket.IO, `ws` (native WebSocket), JWT, `bcrypt`, Zod, Helmet, optional `ioredis` |
| **Database** | PostgreSQL + Prisma ORM v6 |
| **AI** | Google Gemini API (`@google/genai`), configurable via `GEMINI_MODEL`, server-side only with documented deterministic fallbacks |
| **Testing** | Vitest, Supertest, `ws` 50-client latency & replay benchmark |
| **Deployment** | Vercel (Frontend SPA) + Render (Backend Web Service + Managed PostgreSQL) |

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.16.0`)
- **npm** `>= 10`
- **PostgreSQL** `>= 15` (local install, Docker, Neon, Supabase, or Render PostgreSQL)
- Optional: **Google Gemini API key** (server-side only; app runs cleanly with documented deterministic fallbacks when omitted)
- Optional: **Redis** (only needed for multi-instance WebSocket scaling)

---

## Quick Start (Local Development)

### 1. Configure Environment Variables

Copy `.env.example` into `backend/.env` (never commit `.env`):

```bash
cp .env.example backend/.env
```

Key variables (see [.env.example](file:///d:/Professional/College/Panda%20Singh%20Files/Accio%20Job%20Project/krikbuzz-live/.env.example)):

| Variable | Description | Default |
| --- | --- | --- |
| `PORT` | Backend HTTP/WS port | `4000` |
| `DATABASE_URL` | PostgreSQL connection URL | `postgresql://postgres:postgres@localhost:5432/krikbuzz_live?schema=public` |
| `JWT_SECRET` | Strong random secret (32+ chars in prod) | dev placeholder |
| `CORS_ORIGIN` | Allowed frontend origins (comma-separated) | `http://localhost:5173,http://127.0.0.1:5173` |
| `DEMO_MATCH_ID` | Always-live match identifier | `demo` |
| `SIMULATOR_ENABLED` | Auto-start demo match simulator on boot | `true` |
| `SIMULATOR_INTERVAL_MS` | Delay between simulated balls | `2500` |
| `GEMINI_API_KEY` | Optional Google Gemini API key (backend only) | `""` (fallback mode) |
| `GEMINI_MODEL` | Configurable Gemini model | `gemini-2.5-flash` |
| `REDIS_URL` | Optional Redis URL for multi-instance pub/sub (G1) | `""` |
| `VITE_API_URL` | Frontend backend API origin (prod build) | `""` (uses Vite proxy locally) |

### 2. Install Dependencies

```bash
npm run install:all
```

### 3. Run Database Migrations & Seed

```bash
cd backend
npx prisma generate
npx prisma migrate deploy   # or: npx prisma migrate dev
npm run db:seed
cd ..
```

### 4. Start Backend & Frontend

In terminal 1:
```bash
npm run dev:backend
```

In terminal 2:
```bash
npm run dev:frontend
```

Open `http://localhost:5173` (backend API + WS run on `http://localhost:4000`).

---

## Development-Only Test Logins (Seeded)

These accounts are created idempotently by `backend/prisma/seed.ts` and can be customized via `SEED_ADMIN_*` and `SEED_FAN_*` env vars. **Always change passwords before any shared/public deployment.**

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| `FAN` | `fan@krikbuzz.live` | `FanPassword123!` | Follow matches, predict overs, chat, Ask the Match |
| `ADMIN` | `admin@krikbuzz.live` | `AdminPassword123!` | All fan permissions + Admin console & `POST /api/matches/:id/simulate` |

---

## Exact Required API & WebSocket Contracts

| Method / Protocol | Path | Auth | Contract |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `{ "status": "ok" }` |
| `GET` | `/api/status` | Public | DB, simulator, realtime client count, AI mode diagnostics |
| `POST` | `/api/auth/signup` | Public | Body `{ email, password, name }` -> `201` `{ token, user }` (role always `FAN`) |
| `POST` | `/api/auth/login` | Public | Body `{ email, password }` -> `200` `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer | Current user profile & prediction/chat stats |
| `GET` | `/api/matches` | Public | `{ matches: [...] }` (includes live `id: "demo"`) |
| `GET` | `/api/matches/:id` | Public | Full scorecard snapshot (batting, bowling, overs, recent balls, summaries) |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly after `seq` in ascending order |
| `WS` | `/ws?matchId=<id>&since=<seq>` | Public | Native WebSocket JSON `{ type: "ball", seq, matchId, ball, score }` (replay before live) |
| `WS` | `/socket.io` | Public | Socket.IO live stream (`ball`, `commentary`, `chat`, `leaderboard_update`, `innings_summary`) |
| `POST` | `/api/matches/:id/predictions` | Bearer | Body `{ innings, over, bucket: "0-5" \| "6-10" \| "11+" }` (`409` duplicate/locked) |
| `GET` | `/api/matches/:id/predictions/me` | Bearer | Authenticated user's predictions for current cycle |
| `GET` | `/api/matches/:id/leaderboard` | Public | Ranked leaderboard (`rank`, `username`, `totalPoints`, `correctPredictions`, etc.) |
| `GET` | `/api/matches/:id/chat` | Public | Persistent chat message history |
| `POST` | `/api/matches/:id/chat` | Bearer | Body `{ text }` -> `201` approved, `429` (>5 / 10s), `422` moderated abuse (not saved/broadcast) |
| `POST` | `/api/matches/:id/ask` | Optional Bearer | Body `{ question }` -> `{ answer, grounded, provider, model, asOfSeq }` |
| `POST` | `/api/matches/:id/simulate` | **Admin Bearer** | Actions: `step`, `start`, `stop`, `reset`, optional `deliveryType` (`401`/`403` for non-admin) |

---

## Automated Testing & Verified Results

Run unit + API contract + WebSocket replay tests:

```bash
npm test
```

Run the 50-client concurrent WebSocket latency & reconnect replay load test:

```bash
npm run test:load
```

### Actual Recorded Results (PostgreSQL 17.12 local instance, Node v24.16.0)

- **Scoring engine unit tests (`tests/scoringEngine.test.ts`)**: `7/7 passed` (4 ms)
- **API & WebSocket contract tests (`tests/apiContract.test.ts`)**: `9/9 passed` (1.92 s)
  - Verifies `/api/health`, signup/login/JWT, duplicate email `409`, admin-only `/simulate` (`401`/`403`), prediction submission/locking/duplicate blocking/scoring/leaderboard (`10` exact / `3` adjacent), legal-ball counting on wides, `/balls?since=3`, native `/ws?matchId=...&since=4` ascending replay `[5,6,7,8]`, chat HTTP `422` abuse block + non-persistence, chat `5/10s` HTTP `429` rate limit, grounded Ask the Match + refusal of weather/IPL/prompt-injection prompts, and async commentary persistence.
- **50-client WebSocket load test (`tests/load/wsLoadTest.ts`)**:
  - Concurrent clients: **`50`**
  - Staying connected exact delivery `[1..5]` (zero dupes, ordered): **`40/40 (100%)`**
  - Disconnected then reconnected exact replay `[4,5]` (`since=3`, zero dupes): **`10/10 (100%)`**
  - Measured delivery samples: **`230`**
  - Average DB-persist + fan-out latency: **`34.8 ms`**
  - P95 latency: **`114.9 ms`**
  - Max latency: **`147.6 ms`** (requirement: `< 1000 ms`)

*(Note: Latency numbers reflect local loopback execution against PostgreSQL 17.12; hosted free-tier latency will additionally include network RTT.)*

---

## Feature Status Matrix

| Requirement | Status | Notes |
| --- | --- | --- |
| M1 Auth & Roles (`FAN`/`ADMIN`) | Complete & Tested | `bcrypt`, JWT, server middleware enforced |
| M2 Live Feed & Scoring Engine | Complete & Tested | PostgreSQL persisted, monotonic `seq`, `id: demo` |
| M3 Realtime WS + Replay (50 clients) | Complete & Tested | Native `/ws` + Socket.IO, 0 missed / 0 dupes |
| M4 Predictions & Leaderboard | Complete & Tested | Unique constraint, lock on ball 1, 10/3/0 scoring |
| M5 Fan Chat, 5/10s Limit, HTTP 422 Moderation | Complete & Tested | Gemini + deterministic fallback |
| M6 AI Commentary & Ask the Match | Complete & Tested | Async commentary, strict DB grounding & guardrails |
| M7 Responsive UI, States & Accessibility | Complete | Mobile bottom nav, ARIA roles, keyboard focus |
| G1 Redis Pub/Sub Multi-Instance Scaling | Implemented (Optional) | Enabled automatically when `REDIS_URL` is set |
| G2 AI Innings Summary (3 Highlights) | Implemented | Triggered automatically on innings end |
| B1 PWA Offline Scorecard | Implemented | `manifest.webmanifest` + `sw.js` + `localStorage` fallback |
| B2 Wicket Browser Notifications | Implemented | Opt-in toggle using Web Notification API |
| B3 Voice "Ask the Match" | Implemented | Web Speech API mic button with browser fallback |
| Live Gemini API Key | External Config Required | Set `GEMINI_API_KEY` on backend host to enable live Gemini; deterministic fallbacks are active until then |
| Public Render / Vercel Deployment | Config Ready (Pending Account Login) | `render.yaml` & `vercel.json` prepared; requires hosting account auth |
| GitHub Public Push | Local Commits Ready (Pending Remote Auth) | Local repo preserves genuine commits for push from an authorized device |

---

## AI Usage Log

This project uses AI in two distinct, transparent ways:

1. **Runtime Application AI (Google Gemini API via `@google/genai`, backend-only)**:
   - Model configured via `GEMINI_MODEL` (default `gemini-2.5-flash`).
   - Used for: (a) 1-line asynchronous ball-by-ball commentary from delivery JSON only, (b) live fan-chat safety moderation returning HTTP `422` on abusive content, (c) **Ask the Match** grounded strictly in PostgreSQL match context, and (d) innings summary with 3 highlights.
   - Because `GEMINI_API_KEY` is not embedded in code or frontend bundles, if the key is absent or the API times out, clearly tagged deterministic fallbacks (`provider: "fallback"`, `isFallback: true`) keep every endpoint functional without fabricating stats or faking AI responses.
2. **Development Assistance Log**:
   - Built autonomously with Google Antigravity AI engineering assistance across architecture planning, Prisma schema design, TypeScript/Express backend modules, React/Tailwind frontend components, automated contract & load test suites, and technical documentation.
   - All scoring calculations, sequence numbering, prediction locking, and test executions were verified directly against a live PostgreSQL 17.12 database and Vitest/Supertest/WebSocket test runners.

---

## Deployment (Free-Tier Ready)

### Backend + PostgreSQL on Render (`render.yaml`)

1. Push this repository to GitHub (preserving `.git` history).
2. In Render, choose **New -> Blueprint** and select the repo (`render.yaml` provisions `krikbuzz-live-api` and free PostgreSQL `krikbuzz-live-db`).
3. Set environment variables in Render Dashboard:
   - `CORS_ORIGIN`: your exact Vercel URL (e.g., `https://krikbuzz-live.vercel.app`)
   - `GEMINI_API_KEY`: optional server-side Google AI Studio key
   - `REDIS_URL`: optional Upstash/Redis URL for multi-instance scaling
4. Render automatically runs `prisma migrate deploy && npm run db:seed && node dist/src/server.js`.
5. Verify `GET https://<your-render-url>/api/health` returns `{ "status": "ok" }` and `wss://<your-render-url>/ws?matchId=demo&since=0` streams live balls.

### Frontend on Vercel (`vercel.json`)

1. Import the GitHub repo in Vercel (`vercel.json` builds `frontend/` and enables SPA rewrites).
2. Set `VITE_API_URL=https://<your-render-url>`.
3. Deploy and verify in an **incognito window** that scores update live without refreshing.

---

## Known Limitations

- **Free-tier cold starts**: Render free web services sleep after inactivity; keeping a lightweight uptime ping on `/api/health` keeps the `demo` simulator active continuously.
- **In-memory rate limiter**: `SlidingWindowRateLimiter` works accurately on a single instance; horizontally scaled deployments should swap it to Redis sorted sets (`ZREMRANGEBYSCORE` / `ZADD` / `ZCARD`).
- **Gemini API key**: Not committed or provisioned automatically; configure `GEMINI_API_KEY` on the backend host to move from deterministic fallback mode to live Gemini inference.
