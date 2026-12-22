# CampusPulse MVP — Project Context

> **Source of truth** for product scope, demo seed values, roles, and simulation boundaries. See [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) for the full module-by-module plan and [GEMINI.md](../GEMINI.md) for engineering rules.

## Product Summary

**CampusPulse** is a transaction-based college event food platform.

**End-to-end flow:**

> **Create Event → Negotiate Deals (PulseAI) → Select Budget & Meal → Students Select & Prepay → Live Counter Unlocks Price Tiers → Auto-Order at Threshold → Campus Captain Receives Batch → Students Scan QR & Collect → Rescue Rack & Pantry**

The MVP prioritizes a working **Event → Order → Pickup** loop backed by real business logic in a modular monolith (PostgreSQL as the source of truth), with clearly labelled simulated integrations where live third-party APIs are not available.

---

## Roles

| Role | Responsibility |
| --- | --- |
| `ORGANISER` | Creates and publishes events, configures budgets/meal slots/thresholds, reviews and approves PulseAI deals, monitors participants/payments, views analytics. |
| `STUDENT` | Browses open events, selects meals, views meal allowance, completes (simulated) prepayment, tracks the live participant counter and unlocked price tier, presents QR pickup pass. |
| `CAPTAIN` | Views assigned events, checks meal manifest, marks batch received, scans student QR codes (rejecting invalid/duplicate scans), reconciles collected and unclaimed meals. |
| `VENDOR` | Simulated vendor portal: views RFQ requests, submits quotes and pricing tiers, configures menus, views accepted bulk orders. |
| `ADMIN` | Platform-level oversight across events, users, seeded demo data, simulated integrations, and reconciliation. |

---

## Demo Event

Use this canonical seeded event for development, tests, and the competition demo:

| Field | Value |
| --- | --- |
| Event Name | **HackNight 2027** |
| Target Participants | **150** |
| Minimum Threshold | **50** |
| Per-Person Budget | **₹150** |
| Meal Slot | **Dinner** |
| Delivery Time | **8:45 PM** |

### Pricing Tiers *(Demo Values)*

| Locked Participants | Price per Meal |
| --- | --- |
| 1–49 | ₹160 |
| 50–99 | ₹150 |
| 100–149 | ₹140 |
| 150 | ₹125 |

*Only successfully paid participants or reserved sponsor entitlements count toward the locked total. The proposed policy applies the final achieved tier uniformly across the batch (with clear reconciliation/refund rules).*

### Sample Demo Restaurant Quotes *(Illustrative)*

| Restaurant | Base Price | 50 Meals | 100 Meals | 150 Meals |
| --- | --- | --- | --- | --- |
| Restaurant A | ₹160 | ₹150 | ₹140 | ₹125 |
| Restaurant B | ₹150 | ₹145 | ₹135 | ₹130 |
| Restaurant C | ₹180 | ₹155 | ₹145 | ₹135 |

---

## Simulated Integrations

Every simulated integration **must** be explicitly labelled in both:
1. API responses (`simulated: true`), and
2. The UI (`SimulatedBadge`).

List of simulated integrations:

- **PulseAI vendor bids** (RFQ dispatch, restaurant responses, negotiation/counter-offers)
- **Payments** (prepayment processing and payment confirmation)
- **Swiggy order placement** (bulk batch order submission and confirmation)
- **Delivery tracking** (dispatch status and batch arrival updates)
- **Instamart checkout** (Pantry product discovery and replenishment checkout)
- **Refunds** (tier-adjustment and cancellation refunds)
- **NGO donation** (Rescue Rack redistribution / flash-sale claims)

> [!IMPORTANT]
> Documented Swiggy MCP capabilities do **not** include restaurant RFQ, group payment orchestration, batch dispatch, or campus QR pickup. Never represent these as live integrations.

---

## Out of Scope (Not MVP)

- Real payments (live settlement, payment gateways, automated real refunds)
- Real Swiggy integration (production Swiggy MCP ordering/dispatch)
- Real RFQ marketplace (live multi-restaurant bidding and onboarding)
- Captain payroll (payouts, identity/KYC verification)
- Multi-campus support

Additional MVP safety guardrails:
- **Rescue Rack:** Track surplus and run safety-eligibility checks only; do not actually sell or donate prepared food.
- **Pantry:** Shelf-stable packaged goods only.

---

## Core Architecture Snapshot

- **Pattern:** Modular monolith (REST + Socket.IO), PostgreSQL as source of truth.
- **Stack:** React + Vite + TypeScript + Chakra UI + TanStack Query · Node.js + Express + TypeScript · PostgreSQL + Drizzle ORM · Zod · JWT · Socket.IO · OpenAI API · `qrcode` · `html5-qrcode`.
- **Deployment target:** Vercel (frontend) + Render (backend).

### Explicit State Machines

- **Event:** `DRAFT → OPEN → NEGOTIATING → LOCKING → THRESHOLD_REACHED | CANCELLED → ORDER_PLACED → IN_TRANSIT → RECEIVED → DISTRIBUTING → COMPLETED`
- **Participant:** `PENDING → LOCKED → COLLECTED`
- **Payment:** `PENDING → SUCCESS | FAILED → REFUNDED`
- **Batch:** `PENDING → PLACED → IN_TRANSIT → RECEIVED → COMPLETED`

### Key Integrity Constraints

- Unique constraint on `(event_id, user_id)` participant registration.
- Unique event batch key and DB transaction on auto-order creation (prevents duplicate bulk orders).
- Unique, opaque, signed pickup token on QR passes; one-time scan enforcement with timestamp and captain ID.
