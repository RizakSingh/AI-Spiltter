# Expense Splitter — Smart Settlement Optimizer

[![CI](https://github.com/RizakSingh/AI-Spiltter/actions/workflows/ci.yml/badge.svg)](https://github.com/RizakSingh/AI-Spiltter/actions/workflows/ci.yml)

A full-stack MERN application that splits group expenses, settles them up in
real time, and computes the **minimum number of transactions** needed to
square everyone away using a greedy debt-simplification algorithm — with an
in-app AI assistant that can answer balance questions and act on your behalf
using the exact same permission rules as the REST API.

## Features

- **JWT auth** with access + revocable refresh tokens (stored hashed in DB)
- **Groups**: create, join via invite code (one-click copy), remove members (creator-only)
- **Expenses**: equal / percentage / exact splitting with live share validation,
  categorized, paginated + filterable (category/search) history, payer-only
  edit and delete
- **Settle-up payment ledger**: record real-world payments between members so
  debts actually clear, not just get recalculated forever
- **Settlement engine**: O(n log n) debt-simplification algorithm — minimizes
  transaction count instead of naive pairwise settling
- **Live updates everywhere** (Socket.IO): every member viewing a group sees
  new expenses, edits, deletes, and payments the instant they happen — no refresh
- **AI chat assistant** (Claude, tool use): ask "how much do I owe?", "what
  did we spend on food?", or tell it to log an expense / record a payment in
  plain English
- **AI receipt scanning** (Claude Vision) — upload a photo and auto-fill
  amount/category/description; degrades gracefully to manual entry if unconfigured
- **Redis caching** of settlement results (invalidated on new/deleted expenses/payments)
- **Security**: helmet, rate limiting (stricter on auth + AI chat routes),
  NoSQL-injection sanitization, bcrypt password hashing
- **Swagger/OpenAPI docs** at `/api-docs`
- **Structured logging** (winston) + morgan HTTP logs
- **Dockerized** end-to-end: backend, frontend (nginx), MongoDB, Redis via `docker-compose`
- **Tests**: Jest unit tests for the settlement algorithm, split-resolution
  logic, settle-up-payment math, payment authorization rules, membership
  checks, and Socket.IO room gating — all pure functions, no DB/Redis needed
  to run them
- **CI**: GitHub Actions runs the backend test suite and a frontend
  production build on every push/PR
- **Graceful shutdown** on SIGTERM/SIGINT (safe for zero-downtime deploys)

## UI

A glassmorphism design system built with **Tailwind CSS v4**: a soft animated
gradient backdrop, frosted/blurred glass cards, gradient-accented buttons, and
toast notifications instead of raw error text. Every page (login, signup,
dashboard, group detail) shares the same reusable kit in
[`frontend/src/components/ui`](frontend/src/components/ui) — `GlassCard`,
`Button`, `Input`/`Select`, `Avatar` (initials, color-hashed per name),
`Spinner`, and `EmptyState` — plus a `Navbar` and a `ToastContext` for
success/error/info notifications.

The dashboard shows all your groups as glass cards with member counts and a
one-click invite-code copy. Group detail exposes the split types the backend
already supports (equal / percentage / exact) with a live running-total
validator, a receipt-scan upload, paginated expense history with payer-only
delete, member management for the group creator, and a settlement panel that
renders each payoff as a from → to card with avatars.

## AI Assistant

Each group has a floating chat widget (bottom-right, on the group page) backed
by Claude with tool use. It can:

- **Answer questions grounded in real data** — it's instructed to always call
  a `get_group_summary` tool before stating any balance, instead of trusting
  numbers from earlier in the conversation.
- **Add an expense** or **record a settle-up payment** when you explicitly ask
  it to ("add a ₹500 dinner split equally", "mark that I paid Rahul ₹300") —
  parsed into a structured tool call, not a raw DB write.

The assistant has **no privileged access**: `add_expense` and `record_payment`
call the exact same service functions the REST controllers use
(`expenseService`, `paymentService`), so it's bound by the same membership and
authorization checks a human hitting the API directly would face — e.g. it
can't record a payment on behalf of two other members, and it can't touch a
group you're not in. See `backend/src/services/aiAssistantService.js`.

Requires `ANTHROPIC_API_KEY` in `backend/.env` (optional model override via
`ANTHROPIC_CHAT_MODEL`, default `claude-opus-5`). Without a key, the chat
endpoint still responds — it just explains the assistant isn't configured,
same graceful-degradation pattern as receipt scanning.

## Real-Time Layer

A Socket.IO server (`backend/src/config/socket.js`) sits alongside the REST
API. Sockets authenticate with the **same JWT** the REST API uses — not a
separate trust boundary — and joining a group's room re-checks membership
server-side before the join succeeds, so you can't eavesdrop on a group's
live feed just by knowing its ID.

Every mutation (`expense:created/updated/deleted`, `payment:recorded/deleted`,
`group:member-joined/removed`) is broadcast from the **service layer**, not
the controllers — so it fires identically whether the change came from the
REST API, another tab, or the AI assistant's tool calls. No dual code paths
to keep in sync.

## Demo Data

New database, nothing to look at? Seed it with a couple of realistic groups
(4 users, two groups, several expenses across all three split types, a
settle-up payment) over the real HTTP API:

```bash
cd backend
npm run seed              # defaults to BASE_URL=http://localhost:5000/api
```

Prints login credentials for each seeded user at the end (all use password
`password123`) — log in and the dashboard/settlement panel won't be empty.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, React Router, Axios, Vite, Tailwind CSS v4, Socket.IO client |
| Backend | Node.js, Express, Socket.IO |
| AI | Claude (`@anthropic-ai/sdk`) — tool use for the chat assistant, vision for receipt OCR |
| Database | MongoDB (Mongoose) |
| Cache | Redis (ioredis) |
| Auth | JWT (access + refresh), bcrypt |
| Docs | Swagger UI |
| Containerization | Docker, docker-compose |

## Quick Start (Docker — recommended)

```bash
docker compose up --build
```

- Backend: http://localhost:5000
- API docs: http://localhost:5000/api-docs
- Frontend: http://localhost:5173

Set `ANTHROPIC_API_KEY` in your shell (or a `.env` next to `docker-compose.yml`)
before `up` if you want the AI assistant / receipt scanning to actually call
Claude — otherwise both features degrade gracefully.

## Manual Setup

### Backend
```bash
cd backend
cp .env.example .env       # edit secrets + ANTHROPIC_API_KEY (optional)
npm install
npm run dev                 # requires local MongoDB + Redis running
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Running Tests
```bash
cd backend
npm test
```

## Deploying to AWS (suggested path)

1. Push backend + frontend images to **ECR**
2. Run backend on **ECS Fargate** (or a single EC2 with docker-compose for a quick MVP)
3. **MongoDB Atlas** (managed, free tier available) instead of self-hosted Mongo
4. **ElastiCache (Redis)** or keep Redis in the same compose stack for MVP
5. Frontend → **S3 + CloudFront** (static build) or serve via the nginx container
6. Put an **ALB** in front of the backend for TLS + scaling across multiple tasks

## Project Structure

See `backend/src` for the layered architecture (config / models / controllers /
routes / middleware / services / validators / utils) and `frontend/src` for
pages/context/services.

## Why this design (for interviews)

- **Settlement algorithm**: greedy largest-creditor/largest-debtor matching,
  O(n log n), demonstrated + unit-tested in `tests/settlement.test.js`
- **Caching strategy**: settlement results cached per group, invalidated on
  write — classic cache-aside pattern, with graceful degradation if Redis is down
- **Refresh token revocation**: refresh tokens are stored **hashed** in Mongo
  so logout / compromise can actually invalidate a session, unlike pure
  stateless JWT
- **Rate limiting tiers**: stricter limits on auth endpoints (brute-force
  protection) vs general API traffic
- **Pagination**: expense history is paginated at the DB level, not loaded
  in full — matters once groups accumulate thousands of expenses
- **Payments as pseudo-expenses**: a recorded settle-up payment (`from` pays
  `to` some amount) is mathematically identical to an expense paid entirely
  by one person for one person. `financeService` feeds payments straight into
  `calculateSettlement` alongside real expenses — zero special-casing needed
  in the settlement algorithm itself
- **AI agent, least privilege**: the chat assistant's tools call the same
  `expenseService`/`paymentService` functions the REST layer uses, so it can
  never do more than the logged-in user could do by hand — no separate,
  more-trusted code path for AI-driven writes
- **Sockets share the REST trust boundary**: the Socket.IO handshake verifies
  the same JWT as `protect` middleware, and joining a group's room re-checks
  membership server-side — a socket is just another authenticated client, not
  a separate security model to maintain
