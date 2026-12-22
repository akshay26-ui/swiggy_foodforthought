# CampusPulse — Complete Judge Showcase Walkthrough

A stage-ready guide to presenting **CampusPulse** to hackathon judges — covering the pitch, exact demo setup, a step-by-step live walkthrough, design & engineering highlights, honest real-vs-simulated disclosures, and Q&A preparation.

---

## 1. The 30-Second Pitch

> **Problem:** Ordering food for a 150-student college hackathon or club event is broken. Organisers guess headcounts, collect UPI screenshots in spreadsheets, overpay retail prices, and chaos breaks out when boxes arrive at the gate with no way to verify who paid for what. Unclaimed food goes to waste while hostel pantries run out of staples.
>
> **Solution:** **CampusPulse** turns campus event catering into a single **transaction-based loop**: organisers publish an event, negotiate bulk tier quotes with **PulseAI**, students select meals and prepay against an allowance, a **live Socket.IO counter unlocks lower pricing tiers retrospectively**, the batch **auto-orders once at threshold**, a **Campus Captain** verifies sealed crates and scans **single-use HMAC-signed QR passes**, and leftovers route through a safety-checked **Rescue Rack** and **shared Hostel Pantry**.
>
> **Honesty first:** Every external dependency we don't have live access to (vendor bids, payments, Swiggy order placement, delivery tracking, Instamart checkout, refunds, NGO donations) is **explicitly simulated**, flagged with `simulated: true` in the API, and marked with a visible `SIMULATED` pill in the UI. Every business rule, lock, state machine, pricing calculation, QR signature, and reconciliation check is **100% real** in PostgreSQL and Express.

### Primary Survey Evidence
- **Campus Group-Ordering Survey Responses:** [Google Sheets — Primary Survey Evidence](https://docs.google.com/spreadsheets/d/1jEQv0SwiePEnJQ_RLXQxqZhFBhv8ISdQe7QChtuOb_8/edit?resourcekey=&gid=1006992018#gid=1006992018)

---

## 2. Demo Setup & Cheat Sheet

### Running URLs
| Surface | URL | Purpose in Demo |
| --- | --- | --- |
| Marketing Landing | `http://localhost:5173/landing` | Optional opening slide (pop-art hard-shadow hero) |
| Login & Demo Accounts | `http://localhost:5173/login` | One-click seeded login cards |
| UI Component Kit | `http://localhost:5173/dev/components` | Showcases `OrderTracker` bike animation & tokens |
| Theme Preview | `http://localhost:5173/theme-preview` | Live Light/Dark toggle proof |
| API Health Check | `http://localhost:4000/health/db` | Verify `"database": "connected"` |

### Seeded Demo Accounts *(password for all: `demo1234`)*
| Role | Name | Email | Home Route |
| --- | --- | --- | --- |
| `ORGANISER` | Aarav Mehta | `organiser@campuspulse.demo` | `/organiser` |
| `STUDENT` | Rohan Sharma | `student01@campuspulse.demo` | `/student` |
| `CAPTAIN` | Kabir Nair | `captain1@campuspulse.demo` | `/captain` |
| `PANTRY_MANAGER` | Maya Rao | `pantry@campuspulse.demo` | `/pantry` |
| `ADMIN` | Admin | `admin@campuspulse.demo` | `/admin` |

### Recommended Screen Setup
- **Window A (Desktop, ~1280px):** Organiser → Captain → Rescue Rack → Pantry → Analytics
- **Window B (Narrow/Mobile, ~375px wide or DevTools mobile view):** Student event page — shows the mobile-first layout, bottom nav, sticky `"Confirm meal"` bar, and side-by-side live Socket.IO counter updates!
- **Terminal (off to the side or ready to paste):** Prepare `ADMIN_TOKEN` and `EVENT_ID` before going on stage:

```bash
export ADMIN_TOKEN=$(curl -s http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@campuspulse.demo","password":"demo1234"}' \
  | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.token);")

# Reset HackNight 2027 to clean DRAFT state before presenting
curl -s -X POST http://localhost:4000/admin/demo/reset \
  -H "Authorization: Bearer $ADMIN_TOKEN" | node -e "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')), null, 2))"
```

---

## 3. Complete Live Walkthrough (3–4 Minutes)

### Opening *(0:00 – 0:20)* — `/landing`
- **Show:** The CampusPulse hero on `http://localhost:5173/landing` (single orange-to-yellow gradient surface with pop-art hard shadows reserved strictly for marketing).
- **Say:** *"This is CampusPulse — one end-to-end transaction loop for college event food, built on a strict modular monolith with PostgreSQL as the source of truth."*
- **Click:** **Try the live demo** → `/login`. Point out the persistent **Demo mode** banner directly under the top bar (dismissible for the session, reappears on reload) and the **How this demo works** modal.

### Scene 1 — Create & Publish Event *(0:20 – 0:40)* — Window A
- **Action:** Log in as **Organiser (Aarav Mehta)** → `/organiser`. Open **HackNight 2027** (`DRAFT`). Briefly highlight its config: **150 target participants**, **50 minimum threshold**, **₹150 per-person budget**, **Dinner at 8:45 PM**.
- **Click:** **Publish event** (`DRAFT → OPEN`).
- **Point out:** The copyable student share link and scannable QR code appear immediately. Copy the share link.
- **Say:** *"State transitions are enforced server-side with `InvalidTransitionError` guards. Publishing generates an opaque public share token and creates a structured RFQ automatically."*

### Scene 2 — PulseAI Deal Desk & Vendor Bids *(0:40 – 1:10)* — Window A
- **Action:** Switch to the **Deal Desk** tab on **HackNight 2027**. Click **Run PulseAI negotiation** (`OPEN → NEGOTIATING`).
- **Point out:**
  - The animated progression (`requesting → receiving bids → scoring`).
  - The **3-column grid of RestaurantCards** showing rating/score chips, delivery time, capacity, tier pricing table, **quote validity countdown** (transparency rule: never show price without validity), and a counter-offer scenario (*Restaurant C*).
  - The **PulseAI recommends** card with a **4px orange left border**, weighted score breakdown (**40% Price & Value, 20% Capacity & Reliability, 20% Menu Fit, 20% Fulfilment & Risk**), 3 reason bullets, and a muted dashed **`SIMULATED`** badge.
- **Say:** *"Vendor bids are simulated (`SIMULATED_VENDOR_BIDS`). PulseAI runs deterministic weighted scoring on the backend, with an optional OpenAI tool-calling layer that falls back cleanly to deterministic scoring when no key is set."*

### Scene 3 — Approve Quote & Menu *(1:10 – 1:25)* — Window A
- **Action:** Select **Restaurant A** (Base ₹160 → 50: ₹150 → 100: ₹140 → 150: **₹125**). Tick 3 meals:
  - *Paneer Thali* (**₹140** — included under ₹150 allowance)
  - *Masala Dosa Combo* (**₹130** — included)
  - *Paneer Biryani Combo* (**₹170** — ₹20 upgrade)
- **Click:** **Approve deal** (`NEGOTIATING → LOCKING`).
- **Say:** *"Approving locks the quote (rejecting expired quotes with HTTP `409`), writes an audit log, and exposes only approved meals to students."*

### Scene 4 — Student Selects & Prepays (Mobile-First) *(1:25 – 1:55)* — Window B (375px)
- **Action:** Open the copied `/student/events/<shareToken>` link in Window B and log in as **Student (Rohan Sharma)**.
- **Point out:**
  - The **orange-to-yellow gradient header** (`160px` on mobile) with event name, `DeliveryTimeBadge`, and live selection deadline countdown.
  - **Allowance card** showing **`₹150`** in bold weight `800`.
  - **CategoryTile row** (`All Meals`, `Thali`, `Dosa`, `Biryani`) and **horizontal snap-scrolling Lane of `MealCard`s** (Veg/Non-Veg square-and-dot indicator **with text label**, `"Included"` vs yellow `"Upgrade ₹20"` pill, selected state with `2px` orange border **plus** check icon).
  - The **sticky bottom pay bar** (`"You pay ₹X"` + `48px` `"Confirm meal"` orange button with charcoal text).
- **Action:** Pick *Paneer Biryani Combo ₹170* → click **Confirm meal** (or **Confirm and pay** on desktop). Point out the **`DEMO PAYMENT — no real money is charged`** modal and the `Success / Failure / Timeout` scenario selector. Submit with **Success**.
- **Say:** *"Every payment uses an `Idempotency-Key` header. A `PENDING` or `FAILED` payment never increments the locked count — only a confirmed `SUCCESS` inside a DB transaction does."*

### Scene 5 — Live Counter Unlocks Price Tiers *(1:55 – 2:20)* — Side-by-Side (A + B)
- **Action:** Keep Window A (**Overview** tab) and Window B (**Student page**) side-by-side. Run the admin fast-forward endpoint:

```bash
export EVENT_ID=$(curl -s http://localhost:4000/events \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d.events.find(e => e.name === 'HackNight 2027').id);")

# Step 1: Jump to 94 locked (₹150 tier — "6 more participants to reach 100 and unlock ₹140")
curl -s -X POST http://localhost:4000/admin/demo/fast-forward \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d "{\"eventId\":\"$EVENT_ID\",\"targetLockedCount\":94}"

# Step 2 (pause 2 seconds): Jump to 100 locked (₹140 tier unlocks live!)
curl -s -X POST http://localhost:4000/admin/demo/fast-forward \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d "{\"eventId\":\"$EVENT_ID\",\"targetLockedCount\":100}"
```

- **Point out:** The count rolls up smoothly (`400ms`), the orange progress bar advances on the `#E9E9EB` track, and the yellow **`PriceTierBadge`** pulses (`1.0 → 1.04 → 1.0`) as the tier drops from **₹150 → ₹140** on **both** windows without refreshing.
- **Say:** *"Real Socket.IO `/live` rooms broadcast server-calculated pricing engine updates. If the socket drops, the UI automatically falls back to 10-second polling with a `Reconnecting` indicator."*

### Scene 6 — Auto-Order Triggers at 150 *(2:20 – 2:40)* — Side-by-Side (A + B)
- **Action:** Fast-forward to **150** locked meals:

```bash
curl -s -X POST http://localhost:4000/admin/demo/fast-forward \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d "{\"eventId\":\"$EVENT_ID\",\"targetLockedCount\":150}"
```

- **Point out:**
  - Retrospective final tier unlocks **`₹125/meal`** across all 150 meals.
  - One unique batch is created (`<eventId>-BATCH-1`) with `externalOrderRef: "SIM-..."`.
  - Window B now reveals the student's **QR Pickup Pass** (`ACTIVE`, opaque HMAC-SHA256 payload, zero personal data).
- **Say:** *"We tested 150 parallel payment callbacks firing simultaneously — PostgreSQL `SELECT ... FOR UPDATE` row locks plus a unique `batch_key` guarantee exactly 150 locked participants and exactly 1 batch order."*

### Scene 7 — Captain Receives Batch & Animated Order Tracker *(2:40 – 3:05)* — Window A
- **Action:** Log in as **Campus Captain (Kabir Nair)** → `/captain`.
- **Point out:**
  - **Signature `OrderTracker`**: orange delivery bike icon gliding smoothly (`600ms ease-out`, snaps instantly under `prefers-reduced-motion`) across `PLACED → IN_TRANSIT → DELIVERED_TO_CAMPUS → RECEIVED`, explicitly labelled **Simulated delivery tracking**.
  - **Large weight `800` manifest numerals** (`Total locked`, `Collected`, `Remaining`) built for quick reading at an event gate, with `48px` minimum touch targets.
  - Once the simulated Swiggy timer (15s) advances to `IN_TRANSIT`, click **Confirm all** sealed packs → **Mark batch received**.
- **Say:** *"Delivery progress is timer-simulated (`SIMULATED_DELIVERY`). Sealed-pack verification, shortfall logging, and shift reconciliation (`received = collected + unclaimed`) with formula-safe CSV export are real ACID database transitions."*

### Scene 8 — Single-Use QR Scan & Duplicate Rejection *(3:05 – 3:25)* — Window A
- **Action:** Navigate to `/captain/scan`. Paste or scan student01's signed QR token (`passId.<hmac>`):
  1. First scan → **Solid green full-width panel (`200 COLLECTED`)** with checkmark icon, **20px–24px bold** arm's-length text, and audio chime. *(Intentionally zero animation at the gate for speed and clarity.)*
  2. Click **Scan next**, submit the **exact same token** → **Solid red full-width panel (`ALREADY_USED` / Scan Rejected)** with X icon, error chime, and the **prior captain ID & timestamp**.
- **Say:** *"The QR contains no student email, name, or payment info — only an opaque signed ID whose SHA-256 hash is stored in Postgres. Rapid double scans are serialized under row lock so exactly one succeeds, and duplicates feed our QR handover accuracy KPI."*

### Scene 9 — Rescue Rack, Instamart Pantry & Analytics *(3:25 – 3:55)* — Window A
1. **Rescue Rack (`/rescue-rack`):**
   - Point out the demo-only safety banner (*"Demo only — no food is sold or donated in this MVP."*) and the **5-point safety eligibility checklist** (all true → `ELIGIBLE`; any false → `INELIGIBLE` + logged reason). No prepared food can be claimed or disposed without a checklist record (`409 CHECKLIST_REQUIRED`).
2. **Hostel Pantry (`/pantry` — log in as Maya Rao):**
   - **Notice the visual shift!** The route-level `InstamartThemeWrapper` switches from food **orange** to **Instamart deep blue (`#0B2A4A`) header + emerald green primary actions (`#167A42`)**, clearly labelled **`Instamart checkout (simulated)`**.
   - Show the **LOW STOCK** (yellow pill) / **OUT OF STOCK** (danger pill) / **IN STOCK** cards, **Suggested replenishment basket** (`"AI suggestion (simulated)"`), simulated checkout (`SIM-INSTA-...`), and the **shelf-stable & sealed-only** surplus return guard.
3. **Analytics (`/organiser/events/:id/analytics`):**
   - Flash the server-computed KPI cards (conversion, final tier, QR handover accuracy, recovery rate), the **Registered → Selected → Paid → Locked → Collected** Recharts funnel, and the explicit accounting callout:
     > *"Budget savings for the organiser are not Swiggy profit. Shown separately."*

---

## 4. Design System & UX Craft Highlights (Worth Mentioning!)

If judges ask about design, polish, or accessibility, point to these concrete engineering decisions (and optionally open `/dev/components` or `/theme-preview`):

- **Swiggy-inspired Orange Thread:** Orange guides primary actions and active navigation (3px underline on desktop ≥ 900px; orange filled icons in the 4-item mobile bottom nav < 900px).
- **WCAG Contrast Engineering:**
  - Brand buttons use **charcoal `#282C3F` on orange `#FC8019` = 5.41:1 (PASS AA)** — we deliberately **never** put white on orange (**2.55:1 FAIL**).
  - Instamart primary buttons use **white `#FFFFFF` on `#167A42` = 5.39:1 (PASS AA)** (vs. `#1F9D55` **3.49:1 FAIL** for normal text), while keeping `#1F9D55` for accents/borders.
  - Dark-mode demo banner uses **`#E9E9EB` on `#3A2A14` = 11.39:1 (AAA)** instead of literal charcoal (**1.00:1** invisible).
  - All primary audited routes hit **Lighthouse Accessibility 100 / Best Practices 100**.
- **Color is Never the Only Signal:**
  - Active nav links have **bold text + 3px underline** (desktop) / **filled icon + top bar** (mobile).
  - Veg/Non-Veg uses **square outline + dot + text label**.
  - Selected `MealCard` uses **2px orange border + check badge**.
  - Captain scan panels pair **solid color + icon + 20px–24px status text + audio cue**.
  - `SimulatedBadge` uses a **muted dashed border with NO brand orange**, visually separating demo disclaimers from action buttons.
- **Zero Hard-Coded Hexes:** All tokens live in `apps/web/src/theme/tokens.ts`, enforced by both an **ESLint `no-restricted-syntax` rule** and a **Vitest guard test (`no-hex-literals.test.ts`)**.
- **Motion Discipline:** `OrderTracker` bike (`600ms ease-out`) and `LiveCounter` count-up (`400ms`) respect `prefers-reduced-motion: reduce`; **zero animation** on the Captain gate scanner.

---

## 5. Honest Real vs. Simulated Summary

| Layer | Real & Verified in MVP | Simulated & Labelled (`simulated: true`) |
| --- | --- | --- |
| **Database & Concurrency** | PostgreSQL (20 tables, Drizzle ORM, unique constraints, partial index, `SELECT ... FOR UPDATE`) | — |
| **Auth & Roles** | JWT (8h), bcrypt, strict `requireRole` RBAC across 6 roles | Seeded demo accounts (`demo1234`) |
| **Events & State Machines** | Event, Participant, Payment, and Batch transition guards (`409`) | — |
| **PulseAI Deal Desk** | Deterministic 40/20/20/20 scoring, quote expiry (`409`), audit logs | `SIMULATED_VENDOR_BIDS` (seeded quotes + counter-offer); optional OpenAI LLM layer |
| **Payments & Locking** | `Idempotency-Key` dedup, webhook state machine, lock-on-`SUCCESS` txn | `SIMULATED_PAYMENT` (`SUCCESS`/`FAIL`/`TIMEOUT`), `SIMULATED_REFUNDS` |
| **Pricing & Live Updates** | Pure tier engine (`1–49`: ₹160, `50–99`: ₹150, `100–149`: ₹140, `150+`: ₹125) + Socket.IO `/live` + 10s polling | — |
| **Auto-Order & Delivery** | Single-batch transactional trigger (`batch_key`), 5-point validation report | `SIMULATED_SWIGGY` (`SIM-<hex>`), `SIMULATED_DELIVERY` (15s timer) |
| **QR Pickup & Captain** | HMAC-SHA256 opaque passes, SHA-256 hashes, single-use scan, reconciliation & CSV | Underlying meal delivery |
| **Rescue Rack & Pantry** | 5-point safety checklist invariant, low-stock Socket.IO alerts, shelf-stable surplus guard | `SIMULATED_RESCUE_RACK` (demo-only claims), `SIMULATED_INSTAMART` (`SIM-INSTA-<hex>`) |
| **Analytics & CI Guard** | Server-side KPIs, funnel, savings vs. contribution separation, `simulated-flag.test.ts` gating `build:prod` | Underlying simulated transactions |

---

## 6. Likely Judge Q&A (Ready Answers)

1. **"Wait — is this actually calling Swiggy MCP or real payments?"**
   > *"No, and we never hide that. Documented Swiggy MCP does not include multi-restaurant RFQ, group payment orchestration, batch dispatch, or campus QR pickup. Every adapter sits cleanly under `src/integrations/` behind an interface (`PaymentProvider`, `SwiggyOrderAdapter`, `InstamartAdapter`), returns `simulated: true`, and fails the production build if any simulated flag test breaks. Swapping in live APIs requires implementing those interfaces — zero changes to our core business logic."*

2. **"What happens if 150 students hit 'Pay' at the exact same second?"**
   > *"We wrote an integration test firing 150 parallel payment callbacks. PostgreSQL row locks (`SELECT ... FOR UPDATE`) on the event row plus a unique `batch_key` guarantee **exactly 150 locked participants**, **zero duplicate payments**, **exactly 1 batch order**, and a final retrospective tier of **₹125**."*

3. **"What if only 35 students lock before the deadline when the minimum is 50?"**
   > *"A `node-cron` deadline-check job runs every minute (also triggerable via `POST /admin/jobs/run-deadline-check`). Below minimum threshold, the event transitions idempotently to `CLOSED_BELOW_THRESHOLD` and creates simulated refunds (`REFUNDED`, `is_simulated: true`) for every paid student."*

4. **"Isn't there personal data inside the QR code?"**
   > *"No. The QR encodes only `${passId}.${HMAC-SHA256(passId + eventId, QR_SECRET)}`. We store only the SHA-256 hash in PostgreSQL, reject tampered tokens (`400`), wrong-event passes (`403`), and duplicates (`409 ALREADY_USED` with prior timestamp & captain ID)."*

5. **"How does Swiggy benefit financially vs. the college organiser?"**
   > *"On our Analytics screen, we explicitly separate **organiser budget savings** (from unlocking lower volume tiers) from **platform contribution estimate**. They are never conflated."*

6. **"What about food safety for leftover meals in Rescue Rack and Pantry?"**
   > *"Prepared food can never be claimed or disposed without completing a 5-point safety checklist (`409 CHECKLIST_REQUIRED`), and any `false` marks it `INELIGIBLE`. Pantry surplus returns strictly require both `isShelfStable` and `sealedAndPackaged` confirmations."*

---

## 7. Quick Stage Recovery Commands

If anything goes off-script during rehearsal or live judging:
- **Reset HackNight 2027 instantly:** `POST /admin/demo/reset` (command in Section 2).
- **Trigger deadline check manually (`ADMIN`):** `curl -s -X POST http://localhost:4000/admin/jobs/run-deadline-check -H "Authorization: Bearer $ADMIN_TOKEN"`.
- **Full clean DB wipe & reseed (pre-stage only):** `cd campuspulse && npm run db:reset`.
- **Repository:** `https://github.com/shreyanshagrawal/swiggy_hackathon`
