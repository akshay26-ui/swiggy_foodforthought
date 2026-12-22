# CampusPulse MVP

A transaction-based college event food platform built as a modular monolith MVP.

**Core flow:**
`Create Event → Negotiate Deals (PulseAI) → Select Budget & Meal → Students Select & Prepay → Live Counter Unlocks Price Tiers → Auto-Order at Threshold → Campus Captain Receives Batch → Students Scan QR & Collect → Rescue Rack & Pantry`

> **Demo Mode Notice:** Integrations for PulseAI vendor bids, payments, Swiggy order placement, delivery tracking, Instamart checkout, refunds, and NGO donation are **simulated**. All simulated responses include `simulated: true` and are labelled with a `SimulatedBadge` in the UI.

## Documentation

- [docs/CONTEXT.md](docs/CONTEXT.md) — Product summary, roles, demo event (`HackNight 2027`), pricing tiers, simulated integrations, and scope boundaries.
- [GEMINI.md](GEMINI.md) — Engineering rules and testing requirements.
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) — Detailed module breakdown, architecture, database schema, API endpoints, state machine, and roadmap.

## Setup Instructions *(Placeholder)*

> **Status:** Application code has not been scaffolded yet. Replace these placeholders once the frontend and backend packages are initialized.

### Prerequisites

- Node.js (LTS — exact version TBD)
- PostgreSQL (version TBD)
- npm / pnpm (package manager TBD)

### 1. Clone and Install Dependencies

```bash
# git clone <repo-url>
# cd swiggy
# Install backend and frontend dependencies (commands TBD)
```

### 2. Environment Variables

```bash
# Copy example env files once created:
# cp backend/.env.example backend/.env
# cp frontend/.env.example frontend/.env
```

Planned variables:
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Auth token signing secret
- `QR_SIGNING_SECRET` — Opaque pickup token signing secret
- `OPENAI_API_KEY` — For PulseAI structured deal evaluation
- `PORT` — Backend server port
- `VITE_API_URL` / `VITE_SOCKET_URL` — Frontend API and Socket.IO endpoints

### 3. Database Setup & Seed

```bash
# Run Drizzle migrations (command TBD)
# Seed demo data including "HackNight 2027" and demo restaurants (command TBD)
```

### 4. Run Locally

```bash
# Start backend server (command TBD)
# Start frontend dev server (command TBD)
```

### 5. Run Tests

```bash
# Run pricing, state transition, and QR validation tests (command TBD)
```

## Planned Tech Stack

- **Frontend:** React + Vite + TypeScript (strict) + Chakra UI + TanStack Query + `html5-qrcode`
- **Backend:** Node.js + Express + TypeScript (strict) + Socket.IO + Zod + JWT + `qrcode`
- **Database:** PostgreSQL + Drizzle ORM
- **AI:** OpenAI API (structured tool calls)
- **Deployment:** Vercel (frontend) + Render (backend)
