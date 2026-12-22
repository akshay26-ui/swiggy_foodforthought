# CampusPulse MVP — Architecture Overview

CampusPulse is structured as a **modular monolith** backed by PostgreSQL (via Drizzle ORM) and Socket.IO, with a shared Zod contract package (`@campuspulse/shared`) and isolated simulated adapters for every third-party integration.

---

## Modular Monolith Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend (apps/web · React + Vite + Chakra UI)"]
    UI["Role Portals: Organiser · Student · Captain · Pantry · Rescue Rack · Admin · Vendor"]
    SIMUI["SimulatedBadge · SimulatedBanner · HowDemoWorksModal"]
    WSCLIENT["Socket.IO Client (/live)"]
  end

  subgraph Shared["Shared Contracts (packages/shared)"]
    ZOD["Zod Schemas · Enums · Types · Simulation Catalog"]
  end

  subgraph API["Backend API (apps/api · Express + TypeScript)"]
    AUTH["auth (JWT + bcrypt)"]
    EVENTS["events (State Machine + Share Token)"]
    PULSE["pulse-ai (RFQ + Scoring + Optional LLM)"]
    PART["participants (Allowance + Lock Service)"]
    PAY["payments (Idempotency + Callbacks)"]
    PRICE["pricing (Tier Engine 1–49 / 50–99 / 100–149 / 150+)"]
    ORDERS["orders (Auto-Order + FOR UPDATE)"]
    JOBS["jobs (node-cron Deadline Check)"]
    QR["qr (HMAC-SHA256 Passes + Single-Use Scan)"]
    CAP["captain (Manifest + Receive + Reconciliation + CSV)"]
    RESCUE["rescue-rack (5-Point Safety Checklist)"]
    PANTRY["pantry (Inventory + Low-Stock + Surplus)"]
    ANALYTICS["analytics (KPIs + Funnel + Financial Separation)"]
    DEMO["demo (Admin Reset + Fast-Forward)"]
    SOCK["sockets (/live · progress:update · batch:update · pantry:low-stock)"]
  end

  subgraph Adapters["Isolated Simulated Adapters (src/integrations/)"]
    VSIM["vendor-sim (SIMULATED_VENDOR_BIDS)"]
    PSIM["payment (SIMULATED_PAYMENT)"]
    SSIM["swiggy (SIMULATED_SWIGGY + SIMULATED_DELIVERY)"]
    ISIM["instamart (SIMULATED_INSTAMART)"]
  end

  subgraph DB["Source of Truth"]
    PG["PostgreSQL 16 (20 tables · Drizzle ORM · Unique Constraints)"]
  end

  UI -->|REST + JWT| API
  WSCLIENT <-->|WebSocket / Polling| SOCK
  Shared -.-> Client
  Shared -.-> API

  PULSE --> VSIM
  PAY --> PSIM
  ORDERS --> SSIM
  PANTRY --> ISIM

  AUTH --> PG
  EVENTS --> PG
  PULSE --> PG
  PART --> PG
  PAY --> PG
  ORDERS --> PG
  JOBS --> PG
  QR --> PG
  CAP --> PG
  RESCUE --> PG
  PANTRY --> PG
  ANALYTICS --> PG
  DEMO --> PG

  PART --> PRICE
  ORDERS --> PRICE
  ANALYTICS --> PRICE
  PART -->|participant.locked| SOCK
  PART -->|participant.locked| ORDERS
  ORDERS -->|batch:update| SOCK
  PANTRY -->|pantry:low-stock| SOCK
```

---

## One-Page Summary: What Is Real vs. Simulated

### Real Platform Functionality (Production-Grade Logic)
- **PostgreSQL source of truth:** 20 tables with foreign keys, partial unique index on active pickup passes (`WHERE status = 'ACTIVE'`), unique `(event_id, user_id)` participants, unique `idempotency_key` payments, unique `batch_key` event batches, and unique `token_hash` QR passes.
- **Transactional concurrency safety:** `SELECT ... FOR UPDATE` row locks on `events`, `participants`, `payments`, and `pickup_passes` prevent double-locking, duplicate batch orders (tested with 150 concurrent callbacks), and double QR redemptions.
- **Explicit state machines:** Enforced server-side transitions for Event, Participant, Payment, and Batch lifecycles with `409 INVALID_TRANSITION` guards.
- **Backend pricing engine:** Pure tier calculation (`1–49`: ₹160, `50–99`: ₹150, `100–149`: ₹140, `150+`: ₹125), student allowance/upgrade math, and retrospective batch pricing.
- **Real-time Socket.IO (`/live`):** Authenticated event rooms (JWT or public `shareToken`) pushing `progress:update`, `batch:update`, and `pantry:low-stock` events with 10s polling fallback on disconnect.
- **QR pickup security:** Opaque `${passId}.${HMAC-SHA256(passId + eventId, QR_SECRET)}` tokens containing zero personal data; SHA-256 token hashes in DB; atomic single-use redemption recording captain ID, timestamp, and `PICKUP_DUPLICATE_ATTEMPT` audit logs.
- **Captain reconciliation & analytics:** Manifest verification, shortfall tracking, balanced shift-close guard (`received = collected + unclaimed`), formula-safe CSV export, and server-side KPI/funnel calculations separating organiser budget savings from platform contribution estimates.
- **Rescue Rack & Pantry invariants:** Mandatory 5-point safety checklist before any prepared-food claim or disposal (`409 CHECKLIST_REQUIRED`), and shelf-stable + sealed/packaged guard on Pantry surplus returns (`400 SURPLUS_NOT_ELIGIBLE`).

### Simulated Integrations (Explicitly Labelled Everywhere)
Every simulated adapter returns `simulated: true` and `provider: "SIMULATED_<NAME>"` (enforced by `apps/api/src/integrations/simulated-flag.test.ts`, which gates `build:prod`, `Dockerfile`, and `vercel.json`). Every UI screen touching a simulated integration displays `SimulatedBadge` (orange outline) and `SimulatedBanner`, plus the global **"How this demo works"** modal.

| Provider Flag | What Is Simulated in MVP | What Would Be Real in Production |
| --- | --- | --- |
| `SIMULATED_VENDOR_BIDS` | 3–5 seeded restaurant bids & counter-offer scenario | Live merchant RFQ API & partner bidding portal |
| `SIMULATED_PAYMENT` | `SUCCESS` / `FAIL` / `TIMEOUT` scenarios + webhook callback | Live gateway (Razorpay / UPI / Swiggy Pay) with signed webhooks |
| `SIMULATED_SWIGGY` | Synthetic bulk order reference (`SIM-<hex>`) | Authenticated Swiggy bulk order API & kitchen ticket |
| `SIMULATED_DELIVERY` | 10–20s timer stepping `PLACED → IN_TRANSIT → DELIVERED_TO_CAMPUS` | Live courier GPS telemetry & ETA webhooks |
| `SIMULATED_INSTAMART` | Deterministic replenishment suggestion + fake `SIM-INSTA-<hex>` cart | Live Instamart catalog pricing, stock & checkout API |
| `SIMULATED_REFUNDS` | Marks `SUCCESS` payments `REFUNDED` (`is_simulated: true`) below threshold | Gateway refund API returning funds with UTR tracking |
| `SIMULATED_RESCUE_RACK` | Demo-only claim flow (no food sold or donated) | FSSAI-compliant NGO dispatch & cold-chain chain-of-custody |
| `SIMULATED_DEMO` | `POST /admin/demo/reset` and `POST /admin/demo/fast-forward` tooling | Not exposed in production |

> **Optional live integration:** `apps/api/src/modules/pulse-ai/llm.ts` can call OpenAI (`https://api.openai.com/v1/chat/completions`) when `OPENAI_API_KEY` is provided. If unset or unreachable, it falls back seamlessly to deterministic weighted scoring (`source: "deterministic-fallback"`).

---

## Deployment & Runbooks

- [Demo Runbook (2–3 min, 9 scenes)](./DEMO_RUNBOOK.md)
- [Deployment Guide (Render + Vercel)](./DEPLOYMENT.md)
- [MVP Completion Checklist](./MVP_CHECKLIST.md)
- [Project Context](./CONTEXT.md)
