import { createHash } from 'node:crypto';
import {
  DemoPaymentScenarioSchema,
  type DemoPaymentScenario,
} from '@campuspulse/shared';
import { AppError } from '../../utils/errors.js';
import type {
  InitiateChargeInput,
  InitiateChargeResult,
  PaymentProvider,
  ProviderChargeStatus,
} from './payment-provider.js';

export const DEMO_SCENARIO_HEADER = 'x-demo-scenario';

export function parseDemoScenario(
  headerValue: string | undefined,
): DemoPaymentScenario {
  if (!headerValue || headerValue.trim() === '') {
    return 'SUCCESS';
  }
  const normalized = headerValue.trim().toUpperCase();
  const parsed = DemoPaymentScenarioSchema.safeParse(normalized);
  if (!parsed.success) {
    throw new AppError(
      400,
      'INVALID_DEMO_SCENARIO',
      `Invalid X-Demo-Scenario header "${headerValue}". Expected SUCCESS, FAIL, or TIMEOUT.`,
    );
  }
  return parsed.data;
}

function buildSimulatedRef(idempotencyKey: string): string {
  const shortHash = createHash('sha256')
    .update(idempotencyKey)
    .digest('hex')
    .slice(0, 12);
  return `sim_pay_${shortHash}`;
}

/**
 * Simulated payment provider for CampusPulse MVP.
 * Always returns `simulated: true` and `provider: "SIMULATED_PAYMENT"`.
 * - SUCCESS: provider indicates ready to succeed upon callback reconciliation.
 * - FAIL: provider indicates failure upon callback reconciliation.
 * - TIMEOUT: provider stays PENDING to be reconciled via callback later.
 */
export class SimulatedPaymentProvider implements PaymentProvider {
  public readonly name = 'SIMULATED_PAYMENT' as const;

  public async initiateCharge(
    input: InitiateChargeInput,
  ): Promise<InitiateChargeResult> {
    let status: ProviderChargeStatus;
    switch (input.scenario) {
      case 'SUCCESS':
        status = 'SUCCESS';
        break;
      case 'FAIL':
        status = 'FAILED';
        break;
      case 'TIMEOUT':
        status = 'PENDING';
        break;
    }

    return {
      provider: this.name,
      providerRef: buildSimulatedRef(input.idempotencyKey),
      status,
      simulated: true,
      scenario: input.scenario,
    };
  }
}
