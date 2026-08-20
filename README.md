# Expense Splitter — Smart Settlement Optimizer

A full-stack MERN application that splits group expenses and computes the
**minimum number of transactions** needed to settle everyone up, using a
greedy debt-simplification algorithm.

## Features

- **JWT auth** with access + revocable refresh tokens (stored hashed in DB)
- **Groups**: create, join via invite code (one-click copy), remove members (creator-only)
- **Expenses**: equal / percentage / exact splitting with live share validation,
  categorized, paginated history, payer-only delete
- **AI receipt scanning** (Claude Vision API) — upload a photo and auto-fill
  amount/category/description; degrades gracefully to manual entry if unconfigured
- **Settlement engine**: O(n log n) debt-simplification algorithm — minimizes
  transaction count instead of naive pairwise settling
- **Redis caching** of settlement results (invalidated on new/deleted expenses)
- **Security**: helmet, rate limiting (stricter on auth routes), NoSQL-injection
  sanitization, bcrypt password hashing
- **Swagger/OpenAPI docs** at `/api-docs`
- **Structured logging** (winston) + morgan HTTP logs
- **Dockerized** end-to-end: backend, frontend (nginx), MongoDB, Redis via `docker-compose`
- **Tests**: Jest unit tests for the settlement algorithm and split-resolution logic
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

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18, React Router, Axios, Vite, Tailwind CSS v4 |
| Backend | Node.js, Express |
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

## Manual Setup

### Backend
```bash
cd backend
cp .env.example .env       # edit secrets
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
