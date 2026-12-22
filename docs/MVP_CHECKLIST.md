# CampusPulse MVP Completion Checklist

Audit of all **17 MVP requirements** across the CampusPulse full-stack platform (see [ARCHITECTURE.md](ARCHITECTURE.md) and [CONTEXT.md](CONTEXT.md)).

**Progress:** `100%` implemented & unit/integration tested (**17 / 17** requirements). Live PostgreSQL + Playwright Chromium E2E execution is **pending** an active PostgreSQL database (`campuspulse` role/DB) and Chromium browser binaries — see [Environment Verification Gaps](#environment-verification-gaps) below.

| # | Requirement | Status | Implementation | Proving Test(s) |
| --- | --- | --- | --- | --- |
| 1 | Organiser can create and publish an event | [x] Done | `apps/api/src/modules/events/`, `CreateEventPage.tsx`, `EventDetailPage.tsx` (`ShareLinkQrCard`) | `events.test.ts`, `state-machine.test.ts`, `e2e/happy-path.spec.ts` |
| 2 | Restaurant offers can be generated and compared | [x] Done | `apps/api/src/modules/pulse-ai/rfq.service.ts`, `apps/api/src/integrations/vendor-sim/`, `DealDeskTab.tsx` | `rfq.test.ts`, `vendor-sim.test.ts` |
| 3 | PulseAI recommends an offer with an explanation | [x] Done | `apps/api/src/modules/pulse-ai/scoring.ts`, `llm.ts` (optional OpenAI + deterministic fallback), `DealDeskTab.tsx` | `scoring.test.ts` |
| 4 | Organiser can approve a restaurant and menu | [x] Done | `POST /events/:id/approve-quote`, `GET /events/:id/menu`, `DealDeskTab.tsx` | `rfq.test.ts` |
| 5 | Students can register and select meals | [x] Done | `apps/api/src/modules/auth/`, `apps/api/src/modules/participants/`, `RegisterPage.tsx`, `StudentEventPage.tsx` | `auth.test.ts`, `participants.test.ts`, `e2e/happy-path.spec.ts` |
| 6 | Payment success and failure can be simulated | [x] Done | `apps/api/src/integrations/payment/simulated-payment-provider.ts` (`SUCCESS`, `FAIL`, `TIMEOUT`), `DemoPaymentModal.tsx` | `payments.test.ts`, `e2e/payment-scenarios.spec.ts` |
| 7 | Only paid / reserved participants count as locked | [x] Done | `apps/api/src/modules/participants/lock.service.ts` (`FOR UPDATE` transaction + status guard) | `lock.service.test.ts`, `payments.test.ts`, `e2e/payment-scenarios.spec.ts` |
| 8 | Participant counter updates in real time | [x] Done | `apps/api/src/sockets/live.ts` (`/live` rooms + `progress:update`), `LiveCounter.tsx` + 10s polling fallback | `live.test.ts` |
| 9 | Pricing tiers update automatically | [x] Done | `apps/api/src/modules/pricing/tiers.ts` (`1–49`: ₹160, `50–99`: ₹150, `100–149`: ₹140, `150+`: ₹125) | `tiers.test.ts` (boundaries `0,1,49,50,99,100,149,150,151`) |
| 10 | Threshold triggers exactly one batch order | [x] Done | `apps/api/src/modules/orders/auto-order.service.ts` (`FOR UPDATE`, unique `batch_key`), `SimulatedSwiggyAdapter` | `auto-order.test.ts`, `concurrent-checkout.test.ts` (150 parallel callbacks), `deadline-check.test.ts`, `simulated-swiggy-adapter.test.ts` |
| 11 | Student QR passes are generated | [x] Done | `apps/api/src/modules/qr/passes.service.ts` + `token.ts` (opaque HMAC-SHA256 payload), `PickupPassCard.tsx` | `passes.test.ts` |
| 12 | Captain can scan and verify QR codes | [x] Done | `POST /pickup/scan` (`scan.service.ts`), `CaptainScanPage.tsx` (`html5-qrcode` + manual fallback) | `scan.test.ts`, `e2e/happy-path.spec.ts` |
| 13 | Duplicate QR scans are rejected | [x] Done | Atomic `ACTIVE → USED` guard + `PICKUP_DUPLICATE_ATTEMPT` audit log (`409 ALREADY_USED`) | `scan.test.ts` (sequential + concurrent double-scan), `e2e/happy-path.spec.ts` |
| 14 | Captain can reconcile received and collected meals | [x] Done | `apps/api/src/modules/captain/`, `CaptainDashboardPage.tsx`, `CaptainReconciliationPanel.tsx` + CSV export | `captain.test.ts` |
| 15 | Rescue Rack displays eligible surplus records | [x] Done | `apps/api/src/modules/rescue-rack/` (5-point safety checklist), `RescueRackPage.tsx` | `rescue-rack.test.ts` |
| 16 | Pantry supports shared inventory and low-stock alerts | [x] Done | `apps/api/src/modules/pantry/`, `SimulatedInstamartAdapter`, `PantryPage.tsx` + `pantry:low-stock` Socket.IO event | `pantry.test.ts` |
| 17 | All simulated integrations are visibly labelled | [x] Done | `packages/shared/src/simulation.ts`, `SimulatedBadge`, `SimulatedBanner`, `HowDemoWorksModal` | `simulated-flag.test.ts` (also enforced in `build:prod`, `Dockerfile`, and `vercel.json`) |

---

## Live Endpoint Audit (Zero Unauthorized External Calls)

Source scan across `campuspulse/apps/api/src` and `campuspulse/apps/web/src` (excluding test files) for `http://`, `https://`, `razorpay`, `stripe`, `payu`, `paytm`, `cashfree`, `phonepe`, `swiggy.com`, `instamart.in`, and `api.swiggy`:

- `apps/api/src/modules/pulse-ai/llm.ts:126` — `https://api.openai.com/v1/chat/completions` (**optional** LLM explanation layer; skipped automatically when `OPENAI_API_KEY` is unset, falling back to `source: "deterministic-fallback"`).
- Local defaults only (`http://localhost:4000`, `http://localhost:5173`).
- **Result:** Zero live payment, Swiggy, or Instamart API calls exist anywhere in the codebase.

---

## Environment Verification Gaps

The following checks could not be executed in the local build environment (all code/configs are prepared):

1. **PostgreSQL migrations / seed / live API smoke test:** Docker daemon was stopped (`DOCKER_DOWN`), and the host PostgreSQL instance on `localhost:5432` does not have the `campuspulse` role/database. Run `docker compose up -d postgres && npm run db:migrate && npm run db:seed` once Docker is started.
2. **Playwright E2E (`npm run test:e2e`):** All 3 tests in 2 files are discovered via `playwright test --list`, but live execution requires PostgreSQL + Chromium (`npx --workspace=@campuspulse/web playwright install chromium`).
3. **Lighthouse on authenticated routes:** `/login` and `/register` scored **100** Accessibility and **100** Best Practices; authenticated screens (`/organiser/events/:id/analytics`, `/student/events/:shareToken`, `/captain`, `/pantry`, `/rescue-rack`) require a running DB to audit live.
4. **Docker image build:** `Dockerfile` was not built locally while Docker daemon is down.
