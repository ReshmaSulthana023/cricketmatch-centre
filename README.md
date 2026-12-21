# Krikbuzz Live — AI-Powered Real-Time Cricket Match Centre

Krikbuzz Live is a full-stack, real-time cricket match centre built with Next.js, Node.js, Express, Socket.IO, MongoDB, and Groq AI.

## Architecture Overview

- **Live Ball Simulation Engine** (`server/src/simulator/matchSimulator.ts`): Generates realistic cricket deliveries every 3 seconds for the `demo` match, persists each ball with a monotonically increasing `seq` in MongoDB, updates the scoreboard, and broadcasts immediately via Socket.IO (`/ws`).
- **Sequence-Based Missed-Ball Recovery**: Clients connect to `/ws?matchId=demo&since=<lastSeq>`. On reconnect, the server replays all persisted balls with `seq > since` in ascending order before streaming live events.
- **Asynchronous AI Processing** (`server/src/ai/aiService.ts`): Ball commentary and innings summaries run asynchronously via `setImmediate` so the live feed never waits on an LLM response.
- **Grounded Ask the Match**: Backend computes deterministic statistics from MongoDB (`Match` and `Ball` collections) and passes only verified facts to Groq, preventing fabricated statistics.
- **Predictions & Leaderboard**: Fans predict next-over run buckets (`0-5`, `6-10`, `11+`) before the over starts. Exact match = 10 pts, adjacent = 3 pts.
- **Fan Chat & Moderation**: Rate-limited to 5 messages per 10 seconds per user, with AI moderation returning HTTP `422` (`CONTENT_MODERATION_FAILED`) on abusive content.
- **Multi-Instance Scaling**: Optional `REDIS_URL` enables Redis Pub/Sub across multiple WebSocket server instances.

## Setup Instructions

1. Copy `.env.example` to `.env` and configure `MONGODB_URI`, `JWT_SECRET`, and `GROQ_API_KEY`.
2. Start the backend:
   ```bash
   cd server
   npm install
   npm run dev
   ```
3. Start the frontend:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Run automated tests:
   ```bash
   cd server
   npm test
   ```

## Scaling to 100,000 Concurrent Fans

- Horizontal scaling of stateless Express + Socket.IO instances behind a sticky-session load balancer.
- Redis Pub/Sub (`REDIS_URL`) for cross-instance WebSocket event distribution.
- Dedicated background worker process for the ball simulator and AI commentary queue.
- MongoDB Atlas with compound indexes on `(matchId, seq)` and `(userId, matchId, innings, over)`.
