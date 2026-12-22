# CampusPulse MVP — Implementation Plan

The goal is to build a **working end-to-end product, not just a collection of UI screens.**

CampusPulse should be approached as a transaction-based event management platform where the complete journey works end to end:

> **Create Event → Negotiate Deals → Select Meal → Prepay → Unlock Bulk Pricing → Place Order → Distribute → Collect → Retain**

For the MVP, demonstrate the complete journey using a combination of real functionality and clearly labelled simulated integrations.

Based on the 17-page CampusPulse proposal, implementation is divided into **6 major modules**. Pages 15–16 of the proposal recommend prioritising the event engine, simulated PulseAI bidding, participant locks, threshold counter, QR pickup, Pantry, and Rescue Rack rather than attempting the entire long-term platform.

## Table of Contents

- [1. Define the MVP Scope](#1-define-the-mvp-scope)
- [2. Overall Application Workflow](#2-overall-application-workflow)
- [3. User Roles and Application Interfaces](#3-user-roles-and-application-interfaces)
- [4. Detailed Module Implementation](#4-detailed-module-implementation)
- [5. Recommended Technology Architecture](#5-recommended-technology-architecture)
- [6. Database Design](#6-database-design)
- [7. Backend API Structure](#7-backend-api-structure)
- [8. Event State Machine](#8-event-state-machine)
- [9. Development Roadmap](#9-development-roadmap)
- [10. Team Division](#10-team-division)
- [11. Demo Execution Scenario](#11-demo-execution-scenario)
- [12. Build-First Sequence](#12-build-first-sequence)
- [13. MVP Completion Checklist](#13-mvp-completion-checklist)
- [Final Recommendation](#final-recommendation)

---

## 1. Define the MVP Scope

First, distinguish what is being built fully from what is simulated or deferred.

| Core MVP *(Build fully)* | Simulated Integrations *(Demo mode)* | Future Development *(Not MVP)* |
| --- | --- | --- |
| Event management | PulseAI restaurant negotiation and counter-bidding | Actual multi-restaurant RFQ marketplace |
| Meal selection | Prepayment and payment confirmation | Real payment settlement and automatic refunds |
| Participant management | Swiggy bulk order placement | Production Swiggy MCP integration |
| Live participant counter | Delivery tracking and batch arrival | Captain payroll and verification |
| QR pickup system | Instamart checkout | Live Rescue Rack resale and NGO donation |
| Admin dashboards | — | Multi-campus support |

> [!IMPORTANT]
> The proposal explicitly distinguishes documented Swiggy MCP capabilities from proposed capabilities. Restaurant RFQ, group payment orchestration, batch dispatch, and campus QR pickup are **not** documented as existing MCP features. Do not present these integrations as live. *(Proposal, page 13.)*

---

## 2. Overall Application Workflow

| # | Stage | Summary | Mode |
| --- | --- | --- | --- |
| 1 | **Organiser creates an event** | Enters event name, date, venue, expected participants, meal slots, and budget. | Real functionality |
| 2 | **PulseAI negotiates with restaurants** | Sends a simulated RFQ to 3–5 restaurants, receives quotes, and compares prices, menus, and capacity. | Simulated negotiation |
| 3 | **Organiser selects the deal** | Reviews available vendors, selects a restaurant, approves the menu, and configures volume tiers. | Real functionality |
| 4 | **Students select and prepay** | Students open an event link, choose a meal, and complete a simulated payment. | Simulated payment |
| 5 | **Live counter unlocks pricing** | Every successful payment increases the participant count. Pricing tiers update in real time. | Real functionality |
| 6 | **Bulk order is placed** | When the configured threshold is reached, the backend validates the event and generates an order. | Simulated Swiggy order |
| 7 | **Campus Captain receives the batch** | Captain views the order manifest, verifies meal quantities, and marks the batch as received. | Real functionality |
| 8 | **Students collect their meals** | Student presents a unique QR code. Captain scans it and confirms the handover. | Real functionality |
| 9 | **Rescue Rack and Pantry** | Unclaimed meals are recorded for eligibility checks. Pantry displays shared inventory and suggested replenishment. | Simulated operations |

---

## 3. User Roles and Application Interfaces

Build **one responsive web application** with role-based dashboards instead of separate applications. There are four primary roles:

### 1. Organiser Dashboard

- Create and manage events.
- Configure budgets and meal options.
- View restaurant deals.
- Monitor participants and payments.
- Approve bulk orders.
- View pickup and event analytics.

### 2. Student Interface

- Browse available events.
- Select meals.
- View meal allowance.
- Pay or simulate payment.
- View live participant counter.
- Access QR pickup pass.

### 3. Campus Captain Dashboard

- View assigned events.
- Receive batch.
- Check meal manifest.
- Scan student QR codes.
- Reject duplicate scans.
- Reconcile collected and unclaimed meals.

### 4. Restaurant / PulseAI Dashboard

- View RFQ requests.
- Submit restaurant quotes.
- Configure available menus.
- Compare offers.
- View accepted bulk orders.

> **Note:** For the MVP, restaurant bidding can be controlled through seeded data and a simulated vendor portal.

---

## 4. Detailed Module Implementation

Build the application in the following priority order.

### Module 1 — Event Engine

**Priority:** 1
**Objective:** Allow organisers to create events and configure all ordering conditions.

#### Pages to Build

1. Organiser dashboard
2. Create event
3. Event details
4. Event settings
5. Participant management

#### Event Creation Form

| Field | Example |
| --- | --- |
| Event name | HackNight 2027 |
| Date | 15 February |
| Venue | College Auditorium |
| Expected participants | 150 |
| Meal slot | Dinner |
| Delivery time | 8:45 PM |
| Per-person budget | ₹150 |
| Minimum threshold | 50 |
| Target participants | 150 |
| Meal selection deadline | 7 PM |

Additional configuration:

- Vegetarian / non-vegetarian meal options
- Meal allowance
- Sponsor contribution
- Minimum viable order count
- Pricing tiers
- Auto-order authorisation

#### Backend Workflow

```text
Organiser
    |
    v
Create Event
    |
    v
Validate Event Details
    |
    v
Save Event in Database
    |
    v
Generate Unique Event Link
    |
    v
Event Status = DRAFT
    |
    v
Publish Event
    |
    v
Event Status = OPEN
```

#### Important Database Entities

- `User`
- `Event`
- `EventConfiguration`
- `MealSlot`
- `EventParticipant`

---

### Module 2 — PulseAI Deal Desk

**Priority:** 2
**Objective:** Demonstrate how AI negotiates with restaurants to obtain the best group deal. This should be one of the strongest demonstrations.

#### Step 1: Generate an RFQ

When the organiser publishes an event, the backend generates an RFQ:

```json
{
  "eventName": "HackNight 2027",
  "participants": 150,
  "budget": 150,
  "mealSlot": "Dinner",
  "deliveryTime": "20:45",
  "requirements": {
    "vegetarian": true,
    "individualPackaging": true
  }
}
```

#### Step 2: Simulate Restaurant Responses

Seed a database with **5 demo restaurants** with different pricing and meal options.

| Restaurant | Base Price | 50 Meals | 100 Meals | 150 Meals |
| --- | --- | --- | --- | --- |
| Restaurant A | ₹160 | ₹150 | ₹140 | ₹125 |
| Restaurant B | ₹150 | ₹145 | ₹135 | ₹130 |
| Restaurant C | ₹180 | ₹155 | ₹145 | ₹135 |

*Illustrative demo data, not actual restaurant offers.*

#### Step 3: AI Evaluates the Offers

PulseAI considers:

- Price
- Food quality (using supplied demo ratings)
- Menu compatibility
- Restaurant capacity
- Delivery time
- Packaging

For the MVP, implement this with an LLM and structured tool calls. The AI must return **structured output**, not just a conversational recommendation:

```json
{
  "recommendedRestaurant": "Restaurant A",
  "reason": [
    "Lowest projected price at 150 meals",
    "Supports individual packaging",
    "Meets the delivery requirement"
  ],
  "recommendedTier": 150,
  "estimatedPrice": 125
}
```

#### Step 4: Organiser Approves the Deal

The organiser sees three restaurant cards and selects the preferred offer.

| Simulated | Real |
| --- | --- |
| Sending actual RFQs | RFQ generation |
| Restaurant responses | AI comparison |
| Negotiation and counter-offers | Deal recommendation |
| — | Organiser approval |
| — | Saving the approved offer |

---

### Module 3 — Student Ordering and Payment

**Priority:** 3
**Objective:** Convert interested students into committed participants.

#### Student Workflow

```text
Open Event Link
      |
      v
Login / Register
      |
      v
View Event Details
      |
      v
View Approved Menu
      |
      v
Select Meal
      |
      v
View Final Price
      |
      v
Confirm Payment
      |
      v
Payment Successful
      |
      v
Participant Status = LOCKED
```

#### Student Screen Example

> **HackNight 2027** — *Registration open*
>
> **Choose your meal:**
> - Paneer Thali — ₹140
> - Masala Dosa Combo — ₹130
> - Paneer Biryani — ₹170
>
> | Summary | Amount |
> | --- | --- |
> | Meal allowance | ₹150 |
> | Meal price | ₹140 |
> | **You pay** | **₹0** |
>
> *Action:* `Continue to payment demo`
>
> *Illustrative interactive pricing preview. This is not a live checkout.*

#### Payment Simulation

1. Student clicks **Pay**.
2. Backend creates a payment record.
3. Payment simulator returns success or failure.
4. On success, participant status becomes `LOCKED`.
5. Live participant counter updates.

> [!NOTE]
> Do **not** increment the counter when someone merely clicks the payment button. Only successful payments or reserved sponsor entitlements should count.

---

### Module 4 — Live Volume Pricing and Auto-Order

**Priority:** 4 *(Core USP)*
This is the most important technical feature of CampusPulse.

#### Pricing Logic

Assuming an event with **150 target participants** *(demonstration values)*:

| Locked Participants | Price per Meal |
| --- | --- |
| 1–49 | ₹160 |
| 50–99 | ₹150 |
| 100–149 | ₹140 |
| 150 | ₹125 |

#### Live Counter Preview

> **HackNight 2027** — *Live demo*
>
> | Metric | Value |
> | --- | --- |
> | Locked meals | **94 / 150** (62.7% complete) |
> | Current price tier | **₹150** |
> | Next pricing tier | **6 more participants** (reach 100 to unlock ₹140/meal) |

#### Technical Implementation

Use **Socket.IO** for real-time communication:

```text
Student Payment Successful
          |
          v
Backend validates payment
          |
          v
Update Participant Status
          |
          v
Recalculate Locked Count
          |
          v
Update Pricing Tier
          |
          v
Socket.IO Broadcast
          |
          v
All Dashboards Update
```

#### Auto-Order Mechanism

Handle this entirely on the backend:

```text
Payment Confirmed
       |
       v
Threshold Reached?
    /     \
  No       Yes
  |         |
  v         v
Continue  Validate:
          - Event active?
          - Quote valid?
          - Menu approved?
          - Budget approved?
          - Organiser authorised?
               |
               v
          Generate Final Order Manifest
               |
               v
          Create Batch Order
               |
               v
          Order Status = PLACED
```

- Use a **database transaction** and a **unique event batch key** to prevent duplicate orders.
- For the demo, the order placement API should create an internal order and return a clearly labelled simulated Swiggy confirmation.

> **Key product decision:** Define whether the achieved price tier applies retrospectively to every participant or only to subsequent orders. The recommended approach (and proposal assumption) is applying the **final achieved tier to the whole batch**, with a clear pricing and refund/reconciliation rule.

---

### Module 5 — Campus Captain and QR Distribution

**Priority:** 5
**Objective:** Solve the final 50 metres of delivery.

#### Captain Workflow

```text
Captain Login
     |
     v
View Assigned Event
     |
     v
Batch Arrives
     |
     v
Verify Meal Manifest
     |
     v
Mark Batch Received
     |
     v
Open QR Scanner
     |
     v
Scan Student QR
     |
     v
Validate QR
     |
     v
Correct Meal?
     |
     v
Mark as Collected
```

#### QR Functionality

Each locked participant receives a unique QR code containing a signed, unpredictable pickup token—not payment details or unnecessary personal information.

Conceptual payload:

```json
{
  "eventId": "event_123",
  "passId": "pass_456",
  "participantId": "user_789"
}
```

*In production, encode an opaque signed token rather than exposing raw identifiers.*

#### Critical Requirements

- QR generated after order confirmation
- Unique to each participant
- Can only be scanned once
- Wrong-event QR rejected
- Already-collected QR rejected
- Collection timestamp recorded
- Captain ID recorded

Use a browser-based QR scanning library such as `html5-qrcode`. This feature should work **for real** during the demo, even though food delivery itself is simulated.

---

### Module 6 — Rescue Rack and CampusPulse Pantry

**Priority:** 6
Secondary to the ordering loop, but strong differentiators.

#### A. Rescue Rack

**Objective:** Demonstrate responsible surplus recovery.

```text
Event Pickup Window Closes
          |
          v
Find Unclaimed Meals
          |
          v
Record Surplus Quantity
          |
          v
Safety Eligibility Check
          |
          v
      Eligible?
     /         \
   Yes          No
    |            |
    v            v
Eligible     Mark for
Recovery     Safe Disposal
    |
    v
Demo Flash Sale / Donation
```

MVP scope:

- Unclaimed meal counter
- Surplus meal records
- Eligibility checklist
- Rescue Rack listing
- Simulated claim

> [!WARNING]
> Do **not** actually sell or donate prepared food through the MVP. The proposal requires food-safety checks, traceability, and approved operational partners before redistribution. *(Proposal, page 9.)*

#### B. CampusPulse Pantry

**Objective:** Extend the relationship beyond individual events with a simple shared pantry dashboard.

**Hostel Pantry — Demo Inventory Preview (12 items tracked):**

| Item | Quantity | Status |
| --- | --- | --- |
| Maggi | 8 packets | Available |
| Milk | 1 litre | Low stock |
| Biscuits | 12 packets | Available |
| Water | 4 bottles | Low stock |

*Illustrative MVP inventory, not live stock.*

MVP features:

- Add and remove inventory
- Update quantities
- Low-stock notifications
- Suggested replenishment basket
- Simulated Instamart product discovery and checkout

For the MVP, use **shelf-stable packaged goods only**.

---

## 5. Recommended Technology Architecture

Build CampusPulse as a **modular monolith** with clearly separated backend modules—no microservices needed for the MVP.

```mermaid
flowchart TB
    FE["Frontend — React + Vite + TypeScript<br/>(Organiser · Student · Captain · PulseAI / Vendor)"]
    BE["Backend — Node.js + Express<br/>(REST APIs · Auth · Business Logic · Socket.IO)"]
    AI["AI Service<br/>(LLM + Tool Calling)"]
    INT["Integration Layer<br/>(Payment & Swiggy Simulators)"]
    DB[("PostgreSQL + Drizzle ORM<br/>(Users · Events · Meals · Payments · Orders · QR · Pantry)")]

    FE <--> BE
    BE <--> AI
    BE <--> INT
    BE <--> DB
```

### Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React + Vite + TypeScript |
| UI | Chakra UI |
| Backend | Node.js + Express |
| Database | PostgreSQL |
| ORM | Drizzle |
| Real-time | Socket.IO |
| Validation | Zod |
| Authentication | JWT |
| AI | OpenAI API |
| QR generation | `qrcode` |
| QR scanning | `html5-qrcode` |
| API communication | TanStack Query |
| Deployment | Vercel + Render |

---

## 6. Database Design

### Core Entities

| Table | Responsibility |
| --- | --- |
| `users` | All application users |
| `events` | Event information |
| `event_configs` | Budgets, deadlines, and thresholds |
| `meal_slots` | Breakfast, lunch, dinner |
| `restaurants` | Demo restaurant data |
| `restaurant_quotes` | Vendor offers and pricing tiers |
| `meals` | Restaurant menu |
| `participants` | Student event registrations |
| `meal_selections` | Selected meals |
| `payments` | Simulated payment records |
| `event_batches` | Final bulk order |
| `orders` | Batch order information |
| `pickup_passes` | QR entitlements |
| `pickup_records` | Meal collection history |
| `pantry_groups` | Shared pantry groups |
| `pantry_items` | Pantry inventory |
| `rescue_items` | Surplus meal records |

### Entity Relationships

```mermaid
erDiagram
    USERS ||--o{ EVENTS : organizes
    EVENTS ||--o{ MEAL_SLOTS : contains
    EVENTS ||--o{ RESTAURANT_QUOTES : receives
    RESTAURANTS ||--o{ RESTAURANT_QUOTES : submits
    RESTAURANTS ||--o{ MEALS : offers
    EVENTS ||--o{ PARTICIPANTS : has
    USERS ||--o{ PARTICIPANTS : registers
    PARTICIPANTS ||--o{ MEAL_SELECTIONS : selects
    MEALS ||--o{ MEAL_SELECTIONS : chosen
    PARTICIPANTS ||--o{ PAYMENTS : funded_by
    EVENTS ||--o| EVENT_BATCHES : generates
    EVENT_BATCHES ||--o{ ORDERS : contains
    PARTICIPANTS ||--o| PICKUP_PASSES : receives
    PICKUP_PASSES ||--o| PICKUP_RECORDS : redeemed
    EVENT_BATCHES ||--o{ RESCUE_ITEMS : produces
    PANTRY_GROUPS ||--o{ PANTRY_ITEMS : contains
```

> [!IMPORTANT]
> Use **unique constraints** on participant–event registration, pickup tokens, and event batch creation to prevent duplicate registrations, collections, and order placements.

---

## 7. Backend API Structure

Organise the backend by feature rather than putting every route in one folder:

```text
backend/
├── src/
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── events/
│   │   ├── participants/
│   │   ├── restaurants/
│   │   ├── pulse-ai/
│   │   ├── meals/
│   │   ├── payments/
│   │   ├── pricing/
│   │   ├── orders/
│   │   ├── captains/
│   │   ├── qr/
│   │   ├── rescue-rack/
│   │   └── pantry/
│   ├── integrations/
│   │   ├── swiggy/
│   │   ├── payment/
│   │   └── ai/
│   ├── db/
│   │   ├── schema/
│   │   ├── migrations/
│   │   └── seed/
│   ├── middleware/
│   ├── sockets/
│   ├── utils/
│   └── app.js
└── package.json
```

### Essential APIs

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/events` | Create event |
| `GET` | `/events/:id` | Get event |
| `POST` | `/events/:id/publish` | Publish event |
| `POST` | `/events/:id/negotiate` | Generate demo bids |
| `GET` | `/events/:id/quotes` | Get restaurant deals |
| `POST` | `/events/:id/approve-quote` | Approve deal |
| `GET` | `/events/:id/menu` | Get approved menu |
| `POST` | `/events/:id/register` | Register student |
| `POST` | `/participants/:id/select-meal` | Select meal |
| `POST` | `/payments/simulate` | Simulate payment |
| `GET` | `/events/:id/progress` | Get live counter |
| `POST` | `/events/:id/trigger-order` | Trigger batch order |
| `GET` | `/captain/events/:id/manifest` | Get meal manifest |
| `POST` | `/pickup/scan` | Verify QR and collect |
| `GET` | `/events/:id/surplus` | Get surplus data |
| `GET` | `/pantry/:id` | Get pantry inventory |

---

## 8. Event State Machine

Do **not** manage event status using random booleans. Define explicit states and allowed transitions.

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> OPEN : Publish event
    OPEN --> NEGOTIATING : Generate RFQ
    NEGOTIATING --> LOCKING : Approve deal

    state deadline_check <<choice>>
    LOCKING --> deadline_check : Selection deadline
    deadline_check --> THRESHOLD_REACHED : Minimum met
    deadline_check --> CANCELLED : Minimum missed

    THRESHOLD_REACHED --> ORDER_PLACED : Validation passes
    ORDER_PLACED --> IN_TRANSIT : Dispatch simulated
    IN_TRANSIT --> RECEIVED : Captain receives batch
    RECEIVED --> DISTRIBUTING : Pickup begins
    DISTRIBUTING --> COMPLETED : Reconciliation
    COMPLETED --> [*]
    CANCELLED --> [*]
```

Maintain separate state machines for related entities to keep the backend reliable:

- **Participant:** `PENDING → LOCKED → COLLECTED`
- **Payment:** `PENDING → SUCCESS / FAILED → REFUNDED`
- **Batch:** `PENDING → PLACED → IN_TRANSIT → RECEIVED → COMPLETED`

---

## 9. Development Roadmap

A **4-week build** for a competition-ready MVP, assuming a small team working in parallel. *(The proposal's 5–6 week pilot is intended for testing with actual campus partners.)*

### Week 1 — Foundation and Event Engine

**Deliverable:** Event creation working

- Set up frontend and backend.
- Configure PostgreSQL and Drizzle.
- Implement authentication and roles.
- Create event APIs.
- Build organiser dashboard.
- Build event creation form.
- Implement event publishing and links.

**Exit test:** Organiser can create and publish an event.

### Week 2 — PulseAI and Student Ordering

**Deliverable:** Students can lock meals

- Create demo restaurant database.
- Build RFQ generation.
- Implement AI deal comparison.
- Build restaurant offer cards.
- Implement meal selection.
- Build payment simulator.
- Save participant meal commitments.

**Exit test:** Organiser approves a deal and students can select and lock meals.

### Week 3 — Live Pricing and QR Fulfilment

**Deliverable:** Complete ordering loop

- Implement pricing tier calculations.
- Integrate Socket.IO.
- Build live participant counter.
- Implement threshold detection.
- Build automatic batch creation.
- Generate student QR passes.
- Build Captain dashboard and QR scanner.

**Exit test:** Reaching the threshold creates a batch, and the Captain can verify pickups.

### Week 4 — Sustainability and Demo Polish

**Deliverable:** Competition-ready MVP

- Implement Rescue Rack.
- Build Pantry inventory.
- Add simulated Instamart discovery.
- Add order and payment simulation labels.
- Build analytics dashboard.
- Test duplicate payments, QR scans, and failed thresholds.
- Deploy and rehearse the demo.

**Exit test:** Complete end-to-end demonstration without manually editing the database.

---

## 10. Team Division

Suggested division for a 4-developer team:

| Developer | Responsibility | Main Deliverable |
| --- | --- | --- |
| Developer 1 | Frontend | Organiser and student interfaces |
| Developer 2 | Backend | Auth, events, participants, payments |
| Developer 3 | AI + Integrations | PulseAI, restaurant bids, simulations |
| Developer 4 | Fulfilment | Socket.IO, QR, Captain, Pantry, Rescue Rack |

Everyone should work against a **shared API contract**. Do not wait for backend completion before starting frontend development—begin with mocked API responses, then swap in the real endpoints.

---

## 11. Demo Execution Scenario

Tell one continuous story rather than jumping between unrelated features, using a sample event (**HackNight 2027**) with **150 target participants**.

| Scene | Actor / Feature | Action | Live vs Simulated |
| --- | --- | --- | --- |
| **Scene 1** | Organiser | Create an event with a ₹150 budget and 150 target participants. | Live |
| **Scene 2** | PulseAI | Display 3 restaurant offers and let AI recommend the best deal based on price, capacity, and menu compatibility. | Simulated restaurant negotiation |
| **Scene 3** | Students | Open the student interface, select meals, and simulate successful prepayments. | Simulated payment |
| **Scene 4** | Live Counter *(The big moment)* | Watch **`94 → 100 → 150`** update live and unlock pricing tiers. | Live backend + Socket.IO |
| **Scene 5** | Automatic Ordering | At 150, display validation checks and the generated bulk order confirmation. | Simulated Swiggy order placement |
| **Scene 6** | Campus Captain | Mark batch received, scan a student QR, hand over the meal, and demonstrate duplicate QR rejection. | Working QR verification |
| **Scene 7** | Sustainability | Demonstrate surplus eligibility and Pantry inventory / replenishment. | Simulated recovery & Instamart checkout |

---

## 12. Build-First Sequence

Avoid starting with AI, QR, or dashboard polish. Build the **central transaction workflow** first:

1. Create an event.
2. Add a restaurant and its menu.
3. Approve a restaurant quote.
4. Register students.
5. Save their meal selections.
6. Simulate successful payments.
7. Calculate locked participants.
8. Unlock pricing tiers.
9. Create the batch order.
10. Generate QR passes.

Once these 10 steps work end to end, build the rest of the platform around them.

---

## 13. MVP Completion Checklist

**Progress:** `0%` — 0 of 17 requirements completed

- [ ] Organiser can create and publish an event
- [ ] Restaurant offers can be generated and compared
- [ ] PulseAI recommends an offer with an explanation
- [ ] Organiser can approve a restaurant and menu
- [ ] Students can register and select meals
- [ ] Payment success and failure can be simulated
- [ ] Only paid / reserved participants count as locked
- [ ] Participant counter updates in real time
- [ ] Pricing tiers update automatically
- [ ] Threshold triggers exactly one batch order
- [ ] Student QR passes are generated
- [ ] Captain can scan and verify QR codes
- [ ] Duplicate QR scans are rejected
- [ ] Captain can reconcile received and collected meals
- [ ] Rescue Rack displays eligible surplus records
- [ ] Pantry supports shared inventory and low-stock alerts
- [ ] All simulated integrations are visibly labelled

---

## Final Recommendation

Three things determine whether this MVP is impressive:

1. **Real-time experience:** Multiple student sessions can participate simultaneously and see the same counter update.
2. **Actual business logic:** Threshold detection, payment validation, pricing, and QR verification happen in the backend—not as frontend animations.
3. **Seamless demonstration:** The entire journey works without manually editing database values or switching to disconnected mock screens.

Prioritise a reliable **Event → Order → Pickup** loop over making every module visually elaborate.

**Architectural decision to lock in now:** Build CampusPulse as a modular monolith with PostgreSQL as the source of truth. Keeping event, participant, payment, and order modules inside the same backend makes the threshold mechanism significantly easier to implement correctly.

---

**Source:** *CampusPulse Full Product and Business Proposal* (`CampusPulse_Full_Product_and_Business_Proposal.pdf`) — pages 4–8 (core workflow), 12–13 (operating policy and architecture), and 15–16 (execution plan and competition MVP).

> **Next step:** Convert this plan into a complete technical PRD with detailed frontend pages, Drizzle database schemas, API request/response contracts, backend business logic, and GitHub-ready development tasks.
