# CampusPulse

A full-stack campus group food-ordering platform built as a modular monorepo with a **Next.js 16 + Tailwind v4** frontend connected to an **Express 5 + PostgreSQL + Drizzle ORM + Socket.IO** backend and shared **Zod** contracts.

**Core flow:**
`Create Event -> Publish & Share -> Negotiate Deals (PulseAI) -> Approve Quote & Menu -> Students Select & Prepay (Idempotent) -> Live Counter Unlocks Price Tiers -> Auto-Order at Threshold -> Captain Receives Batch -> Students Scan Single-Use QR -> Reconciliation, Rescue Rack & Hostel Pantry`

> **Simulated Integrations Notice:** Vendor RFQ bids, payments/refunds, Swiggy batch order dispatch, live delivery progression, Instamart pantry checkout, and surplus recovery are **simulated**. Every simulated adapter response returns `simulated: true` with `provider: "SIMULATED_<NAME>"` (verified by `npm run test:simulated`), and the UI clearly labels simulated flows.

## Survey & Problem Validation Evidence

Primary campus user-research responses collected during problem discovery (students, fest organisers, and hostel residents at Rishihood University) are documented in the project survey sheet:

- **Campus Food-Ordering & Group Event Survey Responses:** [Google Sheets — Primary Survey Evidence](https://docs.google.com/spreadsheets/d/1jEQv0SwiePEnJQ_RLXQxqZhFBhv8ISdQe7QChtuOb_8/edit?resourcekey=&gid=1006992018#gid=1006992018)

## Architecture

```text
campuspulse/
  packages/shared/     # @campuspulse/shared — Zod v4 schemas, enums, DTOs
  apps/api/            # @campuspulse/api — Express 5, Drizzle ORM, PostgreSQL, Socket.IO (/live)
  apps/web/            # @campuspulse/web — Next.js 16 (App Router), React 19, Tailwind v4, GSAP, Lenis, TanStack Query
  Dockerfile           # API container build (runs simulated-flag audit & Drizzle migrations)
  docker-compose.yml   # Local PostgreSQL 16 + optional services
  render.yaml          # Render Blueprint for API + Postgres
docs/
  ARCHITECTURE.md
  CONTEXT.md
  DEMO_RUNBOOK.md
  DEPLOYMENT.md
  MVP_CHECKLIST.md
```

## Key Backend Routes (`http://localhost:4000`)

- **Health:** `GET /health`, `GET /health/db`
- **Auth (JWT):** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- **Public Events:** `GET /public/events`, `GET /public/events/:shareToken`, `GET /public/events/:shareToken/progress`
- **Events:** `POST /events`, `GET /events`, `GET /events/:id`, `GET /events/:id/progress`, `POST /events/:id/publish`, `GET /events/:id/analytics`
- **PulseAI:** `POST /events/:id/negotiate`, `GET /events/:id/rfq`, `GET /events/:id/quotes`, `GET /events/:id/quotes/:quoteId/meals`, `GET /events/:id/recommendation`, `POST /events/:id/approve-quote`, `GET /events/:id/menu`
- **Participants & Payments:** `POST /events/:id/register`, `GET /events/:id/my-participant`, `POST /participants/:id/select-meal`, `POST /payments/initiate` (`Idempotency-Key`, `X-Demo-Scenario`), `POST /payments/simulate-callback`, `GET /payments/:id`
- **Orders & Admin:** `POST /events/:id/trigger-order`, `POST /admin/jobs/run-deadline-check`, `POST /admin/demo/fast-forward`, `POST /admin/demo/reset`
- **QR & Captain:** `GET /passes/me`, `POST /passes/regenerate`, `POST /pickup/scan`, `GET /captain/events`, `GET /captain/events/:id`, `POST /captain/events/:id/receive`, `GET /captain/events/:id/reconciliation`, `POST /captain/events/:id/close-shift`, `GET /captain/events/:id/export.csv`
- **Rescue Rack (5-point checklist):** `GET /rescue-rack/items`, `POST /rescue-rack/events/:eventId/generate`, `POST /rescue-rack/items/:id/checklist`, `POST /rescue-rack/items/:id/claim`, `POST /rescue-rack/items/:id/dispose`
- **Hostel Pantry:** `GET /pantry/groups`, `GET /pantry/:groupId`, `POST /pantry/:groupId/items`, `PATCH /pantry/:groupId/items/:itemId`, `DELETE /pantry/:groupId/items/:itemId`, `POST /pantry/:groupId/consumption`, `GET /pantry/:groupId/suggestions`, `POST /pantry/:groupId/instamart-checkout`, `POST /pantry/:groupId/reconcile-surplus`
- **Socket.IO (`/live`):** `event:join` / `event:leave` (JWT for `STUDENT`/`ORGANISER`, `shareToken` for public/other roles), `progress:update`, `batch:update`, `pantry:low-stock`

## Frontend Routes (`http://localhost:3000`)

- `/` — Editorial landing page (live public batch progress, approved/preview menu, partner bids, interactive QR pass preview, Pantry & Rescue highlights)
- `/login` — Email/password login, student registration, and quick sign-in cards for seeded roles
- `/order` — Student meal selection, allowance/upgrade calculation, idempotent simulated payment (`SUCCESS` / `FAIL` / `TIMEOUT`), live Socket.IO counter, HMAC-signed QR pass
- `/organiser` — Create/publish events, copy share link, PulseAI negotiation, meal-level quote approval, 5-check auto-order report, live analytics funnel
- `/pulse-ai` — Outbound RFQ JSON, ranked vendor rubric breakdown, and recommendation source
- `/captain` — Assigned batch receipt & shortfall logging, camera/manual QR verification (`html5-qrcode`), reconciliation, close-shift, CSV manifest download
- `/partner` — Read-only partner kitchen bids & counter-offer history (no vendor account is seeded)
- `/rescue-pantry` — 5-point FSSAI surplus checklist, claim/dispose actions, Hostel Pantry CRUD, surplus reconciliation, simulated Instamart refill checkout

## Seeded Accounts

All seeded accounts share password `demo1234`:

- `organiser@campuspulse.demo` (`ORGANISER`)
- `student01@campuspulse.demo` … `student40@campuspulse.demo` (`STUDENT`)
- `captain1@campuspulse.demo`, `captain2@campuspulse.demo` (`CAPTAIN`)
- `pantry@campuspulse.demo` (`PANTRY_MANAGER`)
- `admin@campuspulse.demo` (`ADMIN`)

## Local Setup

### Prerequisites

- Node.js >= 20
- PostgreSQL 16+ (local or via Docker Compose)

### 1. Install Dependencies

```bash
cd campuspulse
npm install
```

### 2. Configure Environment

```bash
cp .env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Ensure `DATABASE_URL`, `JWT_SECRET`, `QR_SECRET`, and `CORS_ORIGIN=http://localhost:3000` are set in `apps/api/.env`, and `NEXT_PUBLIC_API_URL=http://localhost:4000` is set in `apps/web/.env.local`.

### 3. Migrate & Seed Database

```bash
npm run build --workspace=@campuspulse/shared
npm run db:migrate
npm run db:seed
```

### 4. Run Dev Servers

```bash
npm run dev
```

- Web: `http://localhost:3000`
- API: `http://localhost:4000`

### 5. Checks

```bash
npm run typecheck
npm run test:simulated
npm test
npm run lint
npm run build
```

## Asset & Open-Source Credits

- UI motion & interactive components adapted from open-source **React Bits** (`DavidHDev/react-bits`), **GSAP**, **Lenis**, and **Motion**.
- Original culinary & campus photography generated for CampusPulse (`apps/web/public/images/`).
- Icons by **Lucide** (`lucide-react`).
- Typography (SIL OFL): **Bricolage Grotesque**, **Instrument Serif**, **DM Sans**, **JetBrains Mono**.
