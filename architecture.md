# Krikbuzz Live — System Architecture

## 1. Overview

Krikbuzz Live is a mobile-first, full-stack cricket match centre. The application uses a Next.js frontend, an Express/Node.js API, MongoDB for persistent match and fan data, WebSockets for live updates, optional Redis Pub/Sub for multi-instance event distribution, and Groq for selected AI features.

The backend also supports a local demo-match simulator. Real fixtures can be imported from configured cricket-data providers; the demo match remains separate from provider-sourced fixtures.

## 2. High-Level Architecture

```mermaid
flowchart TB
    Fan[Fan / Admin Browser]
    subgraph Frontend[Next.js 15 + React 19]
      Pages[App Router Pages]
      Components[UI Components]
      Context[AuthContext + MatchContext]
      APIClient[API Service]
      SocketClient[Native WebSocket Client]
      PWA[Service Worker + Offline Cache]
    end
    subgraph Backend[Node.js + Express]
      REST[REST API Routes]
      Auth[JWT Authentication + Validation]
      MatchLogic[Match & Cricket Scoring Services]
      Simulator[Demo Match Simulator]
      Realtime[WebSocket Hub: ws + Socket.IO]
      AI[Groq AI Service + Deterministic Fallback]
      Prediction[Prediction & Leaderboard Service]
      Email[Email OTP Service]
      Provider[Cricket Data Provider Service]
    end
    Mongo[(MongoDB)]
    Redis[(Redis Pub/Sub - Optional)]
    Groq[Groq API - Optional]
    CricketAPI[External Cricket Data API - Optional]
    SMTP[SMTP Provider - Optional]

    Fan --> Pages
    Pages --> Components
    Components --> Context
    Context --> APIClient
    Context --> SocketClient
    APIClient -->|HTTP / JSON| REST
    SocketClient <-->|WebSocket events| Realtime
    PWA -. offline scorecard fallback .-> Context
    REST --> Auth
    REST --> MatchLogic
    REST --> Prediction
    REST --> AI
    REST --> Email
    MatchLogic <--> Mongo
    Auth <--> Mongo
    Prediction <--> Mongo
    Simulator --> MatchLogic
    Simulator --> Mongo
    MatchLogic --> Realtime
    AI --> Groq
    AI --> Mongo
    AI --> Realtime
    Email --> SMTP
    Provider <--> CricketAPI
    Provider --> Mongo
    Realtime <--> Redis
```

## 3. Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js 15, React 19, TypeScript | Pages, responsive UI, client-side state |
| Styling/UI | Tailwind CSS, Lucide React | Layout, styling, icons |
| Data fetching | Fetch-based API service, TanStack Query dependency | Communicating with backend APIs and managing server data |
| Backend | Node.js, Express, TypeScript | REST endpoints and application logic |
| Realtime | Native `ws` and Socket.IO | Live ball feed, chat, leaderboard and match events |
| Database | MongoDB with Mongoose | Users, matches, balls, predictions, chat and commentary |
| Cross-instance messaging | Redis Pub/Sub (optional) | Sharing realtime events between backend instances |
| AI | Groq SDK / configured LLM | Commentary, chat moderation and match Q&A/summaries |
| Authentication | JWT, bcryptjs | User authentication, password hashing and role checks |
| Validation/security | Zod, Helmet, CORS, express-rate-limit | Input validation and API protection |
| Email | Nodemailer (optional SMTP) | Email OTP sign-in |
| Testing | Vitest, Supertest, mongodb-memory-server | API and cricket-scoring tests |

## 4. Frontend Architecture

The frontend is located in `client/` and uses the Next.js App Router.

### Main routes

- `/` — home/dashboard and match overview.
- `/matches` — match schedule and match discovery.
- `/matches/[id]` — selected match details and scorecard.
- `/live` — live match experience.
- `/predictions` — fan over-run predictions.
- `/leaderboard` — prediction rankings.
- `/chat` — match fan chat.
- `/ask` — Ask the Match interface.
- `/login` and `/signup` — authentication.
- `/profile` — fan profile and statistics.

### Shared frontend modules

- `src/context/AuthContext.tsx` maintains the signed-in user and authentication state.
- `src/context/MatchContext.tsx` coordinates match data, ball history, predictions, chat, leaderboard state, offline status and wicket alerts.
- `src/hooks/useMatchSocket.ts` opens the native WebSocket connection, tracks the last received sequence number, handles incoming events and reconnects.
- `src/services/api.ts` centralizes HTTP requests to the backend.
- `src/components/` contains reusable scoreboards, ball feed, predictions, chat, leaderboard and Ask the Match UI.
- `public/sw.js`, `manifest.json` and `icon.svg` provide the PWA/service-worker foundation. The match context also stores a score snapshot in local storage for offline fallback.

## 5. Backend Architecture

The backend is located in `server/src/`.

### Application startup

`index.ts` connects to MongoDB, optionally bootstraps an admin account from environment variables, creates the Express app and HTTP server, initializes the realtime hub, ensures the demo match and scheduled matches exist, and starts the demo simulator unless `DISABLE_SIMULATOR=true`.

`app.ts` configures Helmet, CORS, JSON parsing, health endpoints, authentication rate limiting, and mounts the `/api/auth` and `/api/matches` route groups.

### Main backend modules

| Directory / file | Responsibility |
|---|---|
| `routes/auth.ts` | Signup, login, OTP, current user and profile endpoints |
| `routes/matches.ts` | Match, score, chat, prediction, leaderboard, Ask and admin simulation endpoints |
| `middleware/auth.ts` | JWT verification and role-based authorization |
| `middleware/validate.ts` | Request validation |
| `models/` | Mongoose schemas for users, matches, balls, predictions, chat, commentary and OTP records |
| `services/cricketScoring.ts` | Cricket scoring calculations and overs/run-rate helpers |
| `services/cricketApiService.ts` | Fetches and normalizes external fixture data |
| `services/predictionService.ts` | Prediction locking/scoring and leaderboard aggregation |
| `services/emailService.ts` | Email OTP delivery |
| `ai/aiService.ts` | AI commentary, moderation, grounded match answers and innings highlights |
| `simulator/matchSimulator.ts` | Generates demo deliveries and advances match state |
| `sockets/hub.ts` | WebSocket/Socket.IO connections, event broadcasting and missed-ball replay |
| `config/` | Environment configuration and MongoDB connection |

## 6. Data Architecture

MongoDB is the system's persistent data store. The principal collections are represented by the Mongoose models below:

- **User** — account details, password hash, role and fan profile information.
- **Match** — teams, match metadata, innings state, current score, batter/bowler aggregates and sequence counters.
- **Ball** — individual delivery records, including match ID, sequence number, innings, over/ball, runs, extras, wicket details and a scoreboard snapshot.
- **Prediction** — a fan's predicted run bucket for a particular match/innings/over and the points awarded after the over completes.
- **ChatMessage** — match-linked fan messages and moderation status.
- **Commentary** — AI or fallback commentary associated with a delivery sequence.
- **EmailOtp** — temporary email verification/sign-in codes.

The ball sequence (`seq`) is important for ordering and reconnect recovery. The backend stores balls and uses the match ID plus sequence number to retrieve deliveries after a client's last known sequence. Prediction uniqueness is enforced for a user/match/cycle/innings/over combination to prevent duplicate entries.

## 7. Realtime Match Data Flow

1. The frontend loads match details, ball history, chat and leaderboard through REST endpoints.
2. The frontend connects to `/ws?matchId=<id>&since=<last-sequence>`.
3. The backend replays any stored balls whose sequence is greater than `since`, in ascending order.
4. While replay is in progress, new live events are buffered for that connection. The hub sends the replay first and then flushes buffered events, avoiding gaps and duplicate sequence delivery.
5. New simulator or match updates are persisted and broadcast to connected clients.
6. The frontend updates its shared match state and UI when it receives ball, commentary, chat, leaderboard or match-update events.

Both native JSON WebSockets (`ws`) and Socket.IO are supported by the server hub. The current frontend hook uses the native WebSocket endpoint.

## 8. Demo Match and External Fixtures

### Demo match

The simulator produces a delivery approximately every three seconds. Each delivery updates match and ball records, including legal-ball accounting, extras, strike rotation, wickets, overs and scorecard statistics. A per-match mutex protects sequence generation from concurrent simulator steps.

Admin-only simulation controls support starting, pausing, resuming, resetting and stepping the demo match.

### External fixtures

`cricketApiService.ts` retrieves fixture data from a configured cricket data provider and normalizes it into the application's match schedule format. Provider credentials and base URLs are configured through environment variables. The schedule response distinguishes provider-sourced matches from the local demo match. Provider integration is optional; database-backed data remains the fallback when external data is unavailable.

## 9. AI Features and Guardrails

The AI integration is implemented in `server/src/ai/aiService.ts` and uses Groq when an API key is configured.

- **Ball commentary:** generated asynchronously after a delivery so an LLM request does not block the live scoring path. A deterministic template is used if AI is unavailable.
- **Ask the Match:** the backend calculates verified match facts from stored match and ball data, then supplies those facts to the LLM. The model is instructed to answer only from the supplied facts. Unanswerable questions use a refusal/fallback response rather than inventing match statistics.
- **Chat moderation:** deterministic blocked-language checks are applied, with AI moderation used where configured.
- **Innings highlights:** summaries/highlights can be generated from verified innings facts at innings completion.

The AI provider is optional. Core scoring and deterministic fallback behavior do not depend on the Groq API being available.

## 10. Authentication and Security

- Signup creates fan accounts; public signup cannot assign the admin role.
- Login and authenticated endpoints use JWT bearer tokens.
- Passwords are hashed using bcryptjs; plaintext passwords are not stored.
- Admin-only operations are protected by server-side role checks.
- Authentication routes have rate limiting; chat has its own message rate limit and moderation checks.
- Helmet, configured CORS rules, JSON request-size limits and Zod validation add further API protection.
- Secrets and provider credentials are supplied through environment variables and should not be committed to source control.

## 11. Scaling and Reliability

Redis Pub/Sub is optional. When `REDIS_URL` is configured, the realtime hub can distribute events across multiple backend instances. In a multi-instance deployment, run the simulator on only one instance and set `DISABLE_SIMULATOR=true` on secondary instances to avoid duplicate demo deliveries.

For larger deployments, likely next steps include a dedicated simulator/worker process, shared Redis-based chat rate limiting, a load-balanced WebSocket tier, event queues for AI work, and a bounded Redis replay buffer to reduce database load during reconnect storms. These are future scaling improvements, not assumptions about the current deployment.

## 12. Testing

Backend tests are in `server/src/tests/` and run with Vitest. The project includes API/auth and scoring tests, with an in-memory MongoDB option for isolated test runs. The README documents coverage for prediction rules, moderation/rate limits, ball replay, WebSocket behavior, Ask the Match grounding and cricket scoring calculations.

## 13. Configuration and Local Development

Copy `.env.example` to `.env` and configure the required database/authentication values. Optional integrations include Groq, Redis, a cricket-data provider and SMTP.

Typical local startup:

```bash
# Optional local MongoDB and Redis services
docker compose up -d

# Backend
cd server
npm install
npm run seed   # optional admin bootstrap
npm run dev

# Frontend, in another terminal
cd client
npm install
npm run dev
```

Default local URLs:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

## 14. Environment Variables

| Variable | Purpose |
|---|---|
| `PORT` | Backend HTTP port |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional admin bootstrap credentials |
| `GROQ_API_KEY`, `AI_MODEL` | Optional Groq AI configuration |
| `REDIS_URL` | Optional Redis Pub/Sub connection |
| `CRICKET_API_KEY`, `CRICKET_API_URL` | Optional external cricket fixture provider |
| `SPORTMONKS_API_TOKEN`, `SPORTMONKS_API_URL` | Optional Sportmonks provider configuration supported by environment config/health checks |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional email OTP delivery configuration |
| `DISABLE_SIMULATOR` | Disables the demo simulator on secondary instances |
| `NEXT_PUBLIC_API_URL` | Frontend backend API base URL |
| `NEXT_PUBLIC_WS_URL` | Frontend WebSocket base URL |

---

**Architecture note:** This document describes the implementation visible in the project source and README. Optional integrations are identified as optional; deployment-specific infrastructure (such as a production load balancer, queue, or dedicated worker) is not assumed to exist.
