# GEMINI.md — CampusPulse MVP Rules

Read [docs/CONTEXT.md](docs/CONTEXT.md) before making product, data, or architectural changes. Follow [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries and workflows.

## Non-Negotiable Rules

1. **Never fake a feature silently.**
   - Any simulated behaviour (PulseAI vendor bids, payments, Swiggy order placement, delivery tracking, Instamart checkout, refunds, NGO donation) **must**:
     - return `simulated: true` in the API response payload, and
     - display a visible `SimulatedBadge` component in the UI.
   - Do not present simulated integrations as live Swiggy/MCP or live payment features.

2. **Business logic lives in the backend, never only in the frontend.**
   - Pricing tier calculations, locked-participant counts, threshold detection, auto-order creation, event/payment/participant/batch state transitions, and QR token generation/verification must execute and be validated on the backend.
   - Frontend may preview or display server-computed values, never act as the source of truth (e.g., never increment the live counter on button click—only on confirmed backend payment/reservation).

3. **Write tests for pricing, state transitions, and QR validation.**
   - **Pricing:** tier boundary values (`1–49`, `50–99`, `100–149`, `150+`), allowance/budget math, and retroactive batch tier calculation.
   - **State transitions:** all valid and rejected transitions for Event, Participant, Payment, and Batch state machines.
   - **QR validation:** valid single-use scan, duplicate scan rejection, wrong-event QR rejection, invalid/tampered token rejection, and captain/timestamp recording.

4. **Use TypeScript strict mode everywhere.**
   - Enable `"strict": true` in every `tsconfig.json` (frontend, backend, and any shared packages).
   - Validate external inputs and API boundaries with Zod; avoid `any`, unsafe casts, and untyped JSON payloads.

5. **End-of-task reporting.**
   - After completing each task, explicitly state:
     - **What was built**
     - **What was tested** (commands run & results, or why tests were not yet runnable)
     - **What remains**

## UI & Design Craft Default

- **Default skill for all UI changes:** Apply `impeccable` (plus `emil-design-eng`, `design-taste-frontend`, `high-end-visual-design`, and `redesign-existing-projects` where relevant) by default on every frontend creation, redesign, polish, or layout task.
- Keep Swiggy-inspired restraint: warm neutrals (`#fafaf8` / `#ffffff` / `#1e202d`), disciplined `#fc8019` accent, WCAG AA contrast (`#1e202d` ink on `#fc8019` fills), no nested card soup, no harsh cartoon borders, and fresh visual verification in Chrome before claiming done.

## Architecture & Data Integrity Conventions

- **Modular monolith:** Keep backend code organized by feature module (`src/modules/<feature>/`) with third-party/simulated adapters isolated under `src/integrations/`.
- **No random status booleans:** Use explicit state enums and transition guards for Event, Participant, Payment, and Batch lifecycles.
- **Transactional safety:** Wrap participant lock confirmation, threshold checks, and batch order creation in database transactions backed by unique constraints (registration, batch key, pickup token).
- **QR privacy & security:** Encode opaque signed tokens in QR passes—never embed raw payment info or unnecessary personal data.
- **Shared API contracts:** Keep request/response shapes consistent across backend and frontend, including explicit `simulated: true` flags where applicable.
- **MVP scope discipline:** Keep features inside [docs/CONTEXT.md](docs/CONTEXT.md) scope (no real payments, real Swiggy ordering, real RFQ marketplace, captain payroll, or multi-campus features).
