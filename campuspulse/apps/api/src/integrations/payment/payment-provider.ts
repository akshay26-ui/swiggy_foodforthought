import type { DemoPaymentScenario } from '@campuspulse/shared';

export type PaymentProviderName = 'SIMULATED_PAYMENT';
export type ProviderChargeStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export interface InitiateChargeInput {
  participantId: string;
  amount: number;
  idempotencyKey: string;
  scenario: DemoPaymentScenario;
}

export interface InitiateChargeResult {
  provider: PaymentProviderName;
  providerRef: string;
  status: ProviderChargeStatus;
  simulated: true;
  scenario: DemoPaymentScenario;
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  initiateCharge(input: InitiateChargeInput): Promise<InitiateChargeResult>;
}
