import { z } from 'zod';
import { SimulatedIntegrationSchema } from './enums.js';

export const SimulatedProviderSchema = z.enum([
  'SIMULATED_PULSE_AI',
  'SIMULATED_VENDOR_BIDS',
  'SIMULATED_PAYMENT',
  'SIMULATED_SWIGGY',
  'SIMULATED_DELIVERY',
  'SIMULATED_INSTAMART',
  'SIMULATED_REFUNDS',
  'SIMULATED_RESCUE_RACK',
  'SIMULATED_DEMO',
]);

export const SimulatedAdapterResponseFieldsSchema = z.object({
  simulated: z.literal(true),
  provider: SimulatedProviderSchema,
});

export interface SimulatedCatalogEntry {
  readonly integration: z.infer<typeof SimulatedIntegrationSchema>;
  readonly provider: z.infer<typeof SimulatedProviderSchema>;
  readonly name: string;
  readonly whereUsed: string;
  readonly simulatedBehavior: string;
  readonly productionEquivalent: string;
}

export const SIMULATED_INTEGRATIONS_CATALOG: readonly SimulatedCatalogEntry[] =
  [
    {
      integration: 'PULSE_AI_BIDS',
      provider: 'SIMULATED_VENDOR_BIDS',
      name: 'PulseAI Vendor Bids & RFQ Negotiation',
      whereUsed: 'Deal Desk tab (/organiser/events/:id)',
      simulatedBehavior:
        'Generates structured RFQ responses and 3–5 seeded restaurant bids (including one counter-offer scenario) locally. LLM ranking falls back to deterministic weighted scoring when no OpenAI key is configured.',
      productionEquivalent:
        'Live restaurant partner API / merchant RFQ portal with real-time pricing acceptance, SLA commitments, and authenticated bidding.',
    },
    {
      integration: 'PAYMENTS',
      provider: 'SIMULATED_PAYMENT',
      name: 'Student Prepayments',
      whereUsed: 'Student checkout modal (/student/events/:shareToken)',
      simulatedBehavior:
        'SimulatedPaymentProvider honours X-Demo-Scenario (SUCCESS, FAIL, TIMEOUT) with idempotency keys and simulated webhook callbacks. Zero real money is charged.',
      productionEquivalent:
        'PCI-compliant payment gateway (e.g. Razorpay/UPI/Swiggy Pay) with signed asynchronous webhooks, settlement, and reconciliation.',
    },
    {
      integration: 'SWIGGY_ORDER',
      provider: 'SIMULATED_SWIGGY',
      name: 'Swiggy Bulk Batch Order Placement',
      whereUsed: 'Auto-order trigger at threshold & Captain manifest',
      simulatedBehavior:
        'SimulatedSwiggyAdapter validates preconditions and returns a synthetic external reference (SIM-<hex>) with no external order placed.',
      productionEquivalent:
        'Authenticated Swiggy bulk/group order API creating a real merchant order ticket, kitchen queue entry, and GST invoice.',
    },
    {
      integration: 'DELIVERY_TRACKING',
      provider: 'SIMULATED_DELIVERY',
      name: 'Live Delivery Tracking',
      whereUsed: 'Order lifecycle updates & Socket.IO batch:update events',
      simulatedBehavior:
        'Timer-driven progression through PLACED → IN_TRANSIT → DELIVERED_TO_CAMPUS every 10–20 seconds for demonstration purposes.',
      productionEquivalent:
        'Live delivery partner GPS telemetry, rider assignment, ETA webhooks, and campus gate handover confirmation.',
    },
    {
      integration: 'INSTAMART_CHECKOUT',
      provider: 'SIMULATED_INSTAMART',
      name: 'Instamart Pantry Checkout & AI Suggestion',
      whereUsed: 'Shared Pantry page (/pantry)',
      simulatedBehavior:
        'Computes reorder-point replenishment suggestions deterministically (labelled "AI suggestion (simulated)") and returns a fake cart ID (SIM-INSTA-<hex>).',
      productionEquivalent:
        'Live Swiggy Instamart catalog pricing, real-time dark-store stock checks, scheduled replenishment checkout, and delivery tracking.',
    },
    {
      integration: 'REFUNDS',
      provider: 'SIMULATED_REFUNDS',
      name: 'Cancellation & Tier-Adjustment Refunds',
      whereUsed: 'Deadline-check cron job & admin demo trigger',
      simulatedBehavior:
        'Marks SUCCESS payments as REFUNDED with is_simulated: true when an event closes below its minimum threshold at deadline.',
      productionEquivalent:
        'Payment gateway refund API returning funds to the original UPI/card source with UTR tracking and failure retries.',
    },
    {
      integration: 'NGO_DONATION',
      provider: 'SIMULATED_RESCUE_RACK',
      name: 'Rescue Rack Redistribution & Claims',
      whereUsed: 'Rescue Rack (/rescue-rack) & Analytics recovery KPI',
      simulatedBehavior:
        'Tracks unclaimed surplus and enforces the 5-point safety checklist, then marks eligible items CLAIMED via a demo-only flow. No food is sold or donated.',
      productionEquivalent:
        'FSSAI-compliant NGO partner dispatch, cold-chain time-temperature logs, pickup chain-of-custody, and recipient acknowledgements.',
    },
  ] as const;

export const REAL_CAPABILITIES_SUMMARY: readonly string[] = [
  'PostgreSQL schema, foreign keys, unique constraints, and transactional locking (SELECT ... FOR UPDATE).',
  'Explicit state machines for Event, Participant, Payment, and Batch lifecycles.',
  'Backend-enforced pricing tier math (1–49 / 50–99 / 100–149 / 150+) and allowance calculations.',
  'Real-time Socket.IO room broadcasts (/live) for live participant counts and batch updates.',
  'Opaque HMAC-SHA256 signed QR pickup passes with atomic single-use redemption and duplicate-scan rejection.',
  'Captain receiving checks, shift reconciliation (received = collected + unclaimed), and formula-safe CSV export.',
  'Server-side analytics KPI calculations, funnel metrics, and organiser-vs-platform financial separation.',
] as const;
