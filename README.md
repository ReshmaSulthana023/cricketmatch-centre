# Krikbuzz Live — AI-Powered Real-Time Cricket Match Centre

Krikbuzz Live is a mobile-first, full-stack, real-time cricket match centre built with **Next.js 15**, **Node.js / Express**, **native WebSockets (`ws`) + Socket.IO**, **MongoDB**, **Redis Pub/Sub**, and **Groq AI**.

## Features Implemented

### Mandatory (M1–M7)
- **M1 Auth & Roles**: JWT Bearer auth (`POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`). Public signup always enforces `role: "fan"`. Admin role enforced server-side on `POST /api/matches/:id/simulate`. Rate-limited auth routes (`express-rate-limit`).
- **M2 Live Feed & Accurate Scorecard**: Always-live `demo` match simulator driving a delivery every 3 seconds, looping forever with monotonically increasing `seq`. Handles legal balls vs. wides/no-balls, byes/leg-byes, strike rotation, wickets, overs (`legalBalls` only), CRR, RRR, target, full batting & bowling scorecards. Per-match mutex prevents duplicate `seq` collisions.
- **M3 Realtime & Missed-Ball Recovery**: Dual WebSocket hub on **`/ws?matchId=<id>&since=<seq>`** supporting **both native JSON WebSockets (`ws`) and Socket.IO**. Reconnecting clients receive every missed ball (`seq > since`) in ascending order **before** live events (buffered during replay). 50-client fan-out tested < 1s.
- **M4 Predictions & Live Leaderboard**: Predict next-over run buckets (`0-5`, `6-10`, `11+`) before the over starts. Locked when the over begins, unique compound index `(userId, matchId, cycle, innings, over)` prevents duplicate predictions (including race conditions returning HTTP `409`), scored automatically when the over ends (`10` exact, `3` adjacent), live leaderboard broadcast via WebSocket.
- **M5 Fan Chat & Moderation**: Real-time chat per match with sliding-window rate limit (`5` messages / `10` seconds → HTTP `429`), word-boundary abuse filter (avoids false positives like `"audience"`) + Groq AI moderation returning HTTP `422` (`CONTENT_MODERATION_FAILED`).
- **M6 Grounded AI**:
  - Async one-line ball commentary (`setImmediate`) grounded solely in delivery data — never blocks the live feed.
  - "Ask the Match" computes deterministic facts from MongoDB for the current innings and passes **only** verified JSON facts to Groq (with deterministic refusal fallback when unanswerable or when `GROQ_API_KEY` is unset).
- **M7 Product Quality**: Mobile-first tab bar (`Feed`, `Predict`, `Chat`, `Ask AI`), collapsible full batting/bowling scorecard, skeleton loading, empty & error states with Retry, skip-to-content link, `aria-live` score & wicket alerts, `aria-pressed` / `aria-selected` keyboard accessibility.

### Good to Have (G1–G2)
- **G1 Multi-Instance Redis Pub/Sub**: Setting `REDIS_URL` fans out all broadcasts across multiple Express/WebSocket instances (both native `ws` and Socket.IO clients). Use `DISABLE_SIMULATOR=true` on secondary instances so only one simulator writes balls.
- **G2 AI Innings Summary (3 Highlights)**: Generated asynchronously at the end of each innings using verified innings facts and broadcast to all connected clients.

### Bonus Features (+30)
- **PWA Offline Scorecard**: `manifest.json`, `icon.svg`, Service Worker (`sw.js`) with network-first cache fallback for `/api/matches/*` plus `localStorage` snapshot so the scorecard loads offline.
- **Wicket Push Notifications**: Header toggle enabling browser/Service Worker notifications on **live** wickets (skipped during historical replay), plus accessible in-app toast alert (`aria-live="assertive"`).
- **Voice "Ask the Match"**: Microphone button powered by the Web Speech API (`en-IN`) that transcribes and auto-submits spoken questions, plus optional Read Aloud (`speechSynthesis`).

---

## Required API Contract

| Endpoint / Socket | Auth | Description |
| --- | --- | --- |
| `GET /api/health` | Public | Returns `{ "status": "ok", "timestamp": "..." }` |
| `POST /api/auth/signup` | Public | `{ email, password, name }` → `{ token, user }` (always `fan`) |
| `POST /api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| `POST /api/auth/otp/request` | Public | `{ email }` → sends 6-digit one-time sign-in code (30s cooldown, dev preview if SMTP unset) |
| `POST /api/auth/otp/verify` | Public | `{ email, otp, name? }` → verifies OTP and signs in / creates `fan` account |
| `GET /api/auth/me` | Bearer | Returns full user profile + aggregated fan stats |
| `PUT /api/auth/profile` | Bearer | Updates safe profile fields (`name`, `favoriteTeam`, `favoritePlayer`, `favoriteFormat`, `bio`, `location`, `favoriteMoment`, `avatarColor`) |
| `GET /api/matches` | Public | Lists matches with computed `overs`, `runRate`, `requiredRunRate` (optional `?status=live\|upcoming\|completed`) |
| `GET /api/matches/schedule` | Public | Returns `{ live, today, tomorrow, upcoming, completed, demoMatch, dataSource }` — keeps `demo` separate from real live matches |
| `POST /api/matches` | Admin | Schedules a custom fixture (`team1`, `team2`, `seriesName`, `matchFormat`, `venue`, `scheduledStart`) |
| `GET /api/matches/:id` | Public | Single match details + full batting/bowling scorecard |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` every ball with `seq > since` in ascending order |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Native WebSocket (JSON `{ "type": "ball", "seq": <int>, ... }`) & Socket.IO |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/predictions/me` | Bearer | Current user's recent predictions |
| `GET /api/matches/:id/leaderboard` | Public | Ranked leaderboard of fan prediction points |
| `GET /api/matches/:id/chat` | Public | Recent approved fan chat messages |
| `POST /api/matches/:id/chat` | Bearer | `{ text }` — rate-limited (`5/10s`, `429`) & AI-moderated (`422`) |
| `POST /api/matches/:id/ask` | Public | `{ question }` → `{ answer }` grounded in DB stats |
| `POST /api/matches/:id/simulate` | Admin | `{ action: "start" \| "pause" \| "resume" \| "reset" \| "step" }` |

---

## Local Setup

### 1. Configure Environment
```bash
cp .env.example .env
# Edit .env: set MONGODB_URI, JWT_SECRET, and optionally GROQ_API_KEY / REDIS_URL / CRICKET_API_KEY
# Free real cricket fixtures API key: https://cricketdata.org/
```

### 2. Optional: Start MongoDB & Redis with Docker
```bash
docker compose up -d
```

### 3. Install, Seed Admin, and Run Backend
```bash
cd server
npm install
npm run seed   # Optional: creates admin@krikbuzz.live / admin12345 (or ADMIN_EMAIL/ADMIN_PASSWORD)
npm run dev    # Runs on http://localhost:5000
```

### 4. Install and Run Frontend
```bash
cd client
npm install
npm run dev    # Runs on http://localhost:3000
```

### 5. Run Automated Tests
```bash
cd server
npm test
```
Tests run against an in-memory MongoDB (`mongodb-memory-server`) and cover auth/roles, predictions locking & duplicates, moderation & rate limiting, REST ball replay, **Socket.IO + native WebSocket replay**, **50-client < 1s fan-out**, Ask the Match grounding & refusal, and cricket scoring math.

---

## Scaling Across 2 Instances (G1)

```bash
# Terminal 1 (primary + simulator)
PORT=5000 REDIS_URL=redis://localhost:6379 DISABLE_SIMULATOR=false npm run dev

# Terminal 2 (secondary fan-out node)
PORT=5001 REDIS_URL=redis://localhost:6379 DISABLE_SIMULATOR=true npm run dev
```

---

## Walkthrough Prep Notes

1. **How a reconnecting fan gets missed balls:**
   - The client tracks `lastSeq` from every ball received. On reconnect it opens `/ws?matchId=demo&since=<lastSeq>`.
   - On the server (`server/src/sockets/hub.ts`), the connection enters a `replaying` state where incoming live events are appended to a per-socket buffer while MongoDB fetches `{ matchId, seq: { $gt: since } }` sorted by `seq: 1` (using the unique compound index `{ matchId: 1, seq: 1 }`).
   - Replayed balls are sent in ascending order, then buffered live events with `seq > lastReplayedSeq` are flushed with no duplicates or gaps.

2. **How we stop the AI from inventing stats:**
   - The LLM never queries the database or computes math. `server/src/ai/aiService.ts` computes deterministic facts from MongoDB (`Match` and current-innings `Ball` records: exact score, overs, CRR, RRR, sixes, fours, dots, extras, top scorer, top bowler, peak over).
   - It passes only that JSON block with `temperature: 0.1` and explicit refusal instructions: any question outside those facts returns `"I don't have enough match data to answer that question accurately."`.
   - Even without `GROQ_API_KEY`, the deterministic fallback refuses unanswerable topics (weather, pitch, toss, future predictions, career history).

3. **What breaks first at 100,000 concurrent fans:**
   - **First bottleneck:** Single Node.js event loop + single-process in-memory WebSocket fan-out (file descriptors, memory per socket, JSON serialization repeated 100k times) and MongoDB read pressure from 100k simultaneous reconnect replays (`since=<seq>`).
   - **Next bottlenecks:** In-memory chat rate-limit map (not shared across instances — move to Redis sliding window / token bucket), Groq LLM API rate limits on commentary/moderation (decouple via queue/worker + caching).
   - **Mitigations:** Horizontal WS edge pods behind a load balancer with Redis Pub/Sub (or Kafka/NATS), serialized payload broadcast once per event, Redis sorted-set ring buffer for the last 500 balls so reconnect replays never hit MongoDB, and a dedicated simulator worker process (`DISABLE_SIMULATOR=true` on API/WS pods).
