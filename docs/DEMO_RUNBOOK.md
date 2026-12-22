# CampusPulse Demo Runbook (2–3 Minutes)

This runbook walks through the full **9-scene competition demo** without ever editing the database manually. All state resets and jump-aheads use authenticated `ADMIN` endpoints that return explicit `simulated: true` metadata.

---

## Pre-Flight Checklist (5 mins before stage)

1. Start PostgreSQL and services:
   ```bash
   cd campuspulse
   docker compose up -d postgres
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
   - Web app: `http://localhost:5173`
   - API: `http://localhost:4000` (check `http://localhost:4000/health/db` → `"database": "connected"`)

2. Obtain an `ADMIN` JWT for reset / fast-forward commands:
   ```bash
   export ADMIN_TOKEN=$(curl -s http://localhost:4000/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@campuspulse.demo","password":"demo1234"}' \
     | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token);")
   ```

3. Reset **HackNight 2027** to its clean `DRAFT` starting state before every run:
   ```bash
   curl -s -X POST http://localhost:4000/admin/demo/reset \
     -H "Authorization: Bearer $ADMIN_TOKEN" | node -e "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')), null, 2))"
   ```

4. Keep these demo accounts handy (all passwords: `demo1234`):
   | Role | Email | Landing Route |
   | --- | --- | --- |
   | `ORGANISER` | `organiser@campuspulse.demo` | `/organiser` |
   | `STUDENT` | `student01@campuspulse.demo` | `/student` |
   | `CAPTAIN` | `captain1@campuspulse.demo` | `/captain` |
   | `PANTRY_MANAGER` | `pantry@campuspulse.demo` | `/pantry` |
   | `ADMIN` | `admin@campuspulse.demo` | `/admin` |

5. Open two browser windows (or normal + incognito):
   - **Window A:** Organiser / Captain / Pantry
   - **Window B:** Student (to show live Socket.IO counter updates side-by-side)

---

## 2–3 Minute Script (9 Scenes)

### Scene 1 — Organiser creates / opens & publishes event *(0:00 – 0:20)*
- **Where:** Window A → `/login` → click **Organiser (Aarav Mehta)** demo account → `/organiser`.
- **Action:** Open **HackNight 2027** (or show `/organiser/events/new` briefly with target `150`, min threshold `50`, budget `₹150`, dinner `20:45`). Click **Publish event** (`DRAFT → OPEN`).
- **Point out:** The copyable student share link and QR code appear immediately. Copy the share URL.
- **Say:** *"Every state transition is enforced server-side. Publishing generates an opaque share link and an initial structured RFQ."*

### Scene 2 — PulseAI negotiates vendor bids *(0:20 – 0:45)*
- **Where:** Window A → **Deal Desk** tab on **HackNight 2027**.
- **Action:** Click **Run PulseAI negotiation** (`OPEN → NEGOTIATING`). Point at the **SIMULATED** badge, the 3–5 vendor cards (Restaurant A base ₹160 → ₹125 at 150 meals; Restaurant C counter-offer scenario), and the **PulseAI recommends** card.
- **Say:** *"RFQ negotiation and vendor bids are clearly labelled SIMULATED (`SIMULATED_VENDOR_BIDS`). PulseAI scores offers deterministically on price (40%), capacity (20%), menu fit (20%), and fulfilment risk (20%), with an optional LLM explanation layer."*

### Scene 3 — Organiser selects budget & approves menu *(0:45 – 1:00)*
- **Where:** Window A → **Deal Desk** tab.
- **Action:** Select **Restaurant A**, tick 2–3 meals (e.g., *Paneer Thali ₹140*, *Masala Dosa Combo ₹130*, *Paneer Biryani Combo ₹170*), click **Approve deal** (`NEGOTIATING → LOCKING`).
- **Say:** *"Once approved, students can only pick from this approved menu. The event moves into LOCKING, and allowances are computed on the backend."*

### Scene 4 — Student selects meal & prepays (simulated) *(1:00 – 1:20)*
- **Where:** Window B → paste the student share link `/student/events/<shareToken>` → log in as **Student (`student01@campuspulse.demo`)**.
- **Action:** Pick *Paneer Biryani Combo ₹170* (shows `Upgrade: ₹20`, `You pay: ₹20`) or *Paneer Thali ₹140* (`Included`), click **Confirm and pay**, keep **Success** scenario, click **Pay (Demo)**.
- **Say:** *"This payment modal is explicitly labelled DEMO PAYMENT (`SIMULATED_PAYMENT`). Notice the Idempotency-Key — a failed or pending payment never increments the locked counter."*

### Scene 5 — Live counter unlocks pricing tier *(1:20 – 1:45)*
- **Where:** Keep Window A (**Overview** tab) and Window B (**Student event page**) visible side-by-side.
- **Action:** Fast-forward to **94** locked meals, then **100** locked meals so the audience sees the live Socket.IO tier drop from **₹150** to **₹140** without refreshing:
  ```bash
  export EVENT_ID=$(curl -s http://localhost:4000/events \
    -H "Authorization: Bearer $ADMIN_TOKEN" \
    | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.events.find(e => e.name === 'HackNight 2027').id);")

  # Jump to 94 (still ₹150 tier — "6 more to unlock ₹140")
  curl -s -X POST http://localhost:4000/admin/demo/fast-forward \
    -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d "{\"eventId\":\"$EVENT_ID\",\"targetLockedCount\":94}"

  # Pause 2 seconds, then unlock 100 (₹140 tier!)
  curl -s -X POST http://localhost:4000/admin/demo/fast-forward \
    -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d "{\"eventId\":\"$EVENT_ID\",\"targetLockedCount\":100}"
  ```
- **Say:** *"Fast-forward uses simulated payments (`SIMULATED_PAYMENT`) to jump the demo without manual SQL edits. Real Socket.IO broadcasts update every screen simultaneously from the backend pricing engine."*

### Scene 6 — Auto-order triggers at 150 *(1:45 – 2:05)*
- **Where:** Window A & Window B visible.
- **Action:** Fast-forward to **150** locked meals:
  ```bash
  curl -s -X POST http://localhost:4000/admin/demo/fast-forward \
    -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d "{\"eventId\":\"$EVENT_ID\",\"targetLockedCount\":150}"
  ```
- **Point out:** Tier unlocks **₹125/meal** retrospectively across the batch, `batchTriggered: true`, unique batch key (`<eventId>-BATCH-1`), and `externalOrderRef: "SIM-..."`. Student's QR pickup pass now appears on Window B.
- **Say:** *"At 150 locked meals, a single DB transaction locks the event row, runs the 5-point validation check, creates exactly one batch, and hands off to `SIMULATED_SWIGGY` — no duplicate orders even under 150 concurrent callbacks."*

### Scene 7 — Campus Captain receives batch *(2:05 – 2:20)*
- **Where:** Window A → log in as **Campus Captain (`captain1@campuspulse.demo`)** → `/captain`.
- **Action:** Show the meal manifest and **SIMULATED** banner. Once the simulated delivery timer (15s) advances the batch to `IN_TRANSIT`, click **Confirm all** sealed packs → **Mark batch received**.
- **Say:** *"Delivery tracking is timer-simulated (`SIMULATED_DELIVERY`). Receiving checks and shift reconciliation (`received = collected + unclaimed`) are real ACID database transitions."*

### Scene 8 — QR scan & duplicate rejection *(2:20 – 2:40)*
- **Where:** Window A → `/captain/scan`.
- **Action:** Scan or paste student01's signed QR token (`passId.<hmac>`) → click **Verify & Collect** → green **200 COLLECTED** banner with audio cue. Click **Scan next** and submit the **exact same token** → red **ALREADY_USED / Scan Rejected** showing prior captain ID and timestamp.
- **Say:** *"QR passes carry opaque HMAC-SHA256 tokens with zero personal data. Single-use redemption runs under row locking, and duplicate attempts are logged for our QR handover accuracy KPI on `/organiser/events/:id/analytics`."*

### Scene 9 — Rescue Rack & Pantry *(2:40 – 3:00)*
- **Where:** Window A → `/rescue-rack` (log in as Captain/Organiser/Admin), then `/pantry` (`pantry@campuspulse.demo`).
- **Action:**
  - On `/rescue-rack`, point out the disclaimer banner (*"Demo only — no food is sold or donated in this MVP."*) and the 5-point safety eligibility checklist (all true → `ELIGIBLE`; any false → `INELIGIBLE` + logged reason).
  - On `/pantry`, show the low-stock badges (*Milk*, *Water*), the **Suggested replenishment basket** labelled **"AI suggestion (simulated)"**, and the simulated Instamart checkout returning `SIM-INSTA-...`.
  - Optionally flash `/organiser/events/:id/analytics` to show the funnel chart and the note: *"Budget savings for the organiser are not Swiggy profit. Shown separately."*

---

## Simulated Integration Speaking Checklist

Use this checklist so every judge knows exactly what is simulated vs. real (you can also click **"How this demo works"** in the top banner during Q&A):

- [ ] **PulseAI vendor bids (`SIMULATED_VENDOR_BIDS`)** — *"Seeded restaurants respond locally with tiered quotes and one counter-offer scenario; in production this would be a live merchant RFQ API."*
- [ ] **Student payments (`SIMULATED_PAYMENT`)** — *"Zero real money is charged. Supports `SUCCESS`, `FAIL`, and `TIMEOUT` with real idempotency keys and webhook-style callback reconciliation."*
- [ ] **Swiggy bulk order (`SIMULATED_SWIGGY`)** — *"Auto-order validation, `FOR UPDATE` locking, and duplicate-batch prevention are real; the order confirmation `SIM-<hex>` is simulated."*
- [ ] **Delivery tracking (`SIMULATED_DELIVERY`)** — *"A 10–20s demo timer advances `PLACED → IN_TRANSIT → DELIVERED_TO_CAMPUS` and emits real Socket.IO `batch:update` events."*
- [ ] **Instamart checkout (`SIMULATED_INSTAMART`)** — *"Low-stock alerts are computed from real DB reorder points; replenishment suggestions are labelled 'AI suggestion (simulated)' and checkout returns a fake `SIM-INSTA-<hex>` cart."*
- [ ] **Refunds (`SIMULATED_REFUNDS`)** — *"The deadline-check cron job marks `SUCCESS` payments as `REFUNDED` (`is_simulated: true`) when an event closes below its minimum threshold."*
- [ ] **Rescue Rack / NGO donation (`SIMULATED_RESCUE_RACK`)** — *"Tracks unclaimed surplus and enforces the 5-point safety checklist in PostgreSQL; claims are demo-only — no food is sold or donated."*
- [ ] **What is real** — *"PostgreSQL schema & constraints, pricing tier math, state machines, concurrent locking, Socket.IO `/live` rooms, HMAC-signed single-use QR scans, shift reconciliation, and server-side analytics."*

---

## Emergency Reset / Recovery

If anything goes off-script during rehearsal or live judging:
- Reset **HackNight 2027** without restarting servers: `POST /admin/demo/reset` (command in Pre-Flight step 3).
- Trigger deadline check manually (`ADMIN` only): `POST /admin/jobs/run-deadline-check`.
- Full database wipe & reseed (last resort, before going on stage): `npm run db:reset`.
