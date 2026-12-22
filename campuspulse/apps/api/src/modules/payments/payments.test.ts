import { randomUUID } from 'node:crypto';
import { ApiErrorSchema, PaymentResponseSchema } from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import {
  parseDemoScenario,
  SimulatedPaymentProvider,
} from '../../integrations/payment/index.js';
import { signAccessToken } from '../auth/jwt.js';
import type {
  ParticipantRecord,
  ParticipantsRepository,
} from '../participants/participants.repository.js';
import type {
  PaymentRecord,
  PaymentsRepository,
} from './payments.repository.js';
import { createPaymentsRouter } from './payments.router.js';
import { createPaymentsService } from './payments.service.js';

const TEST_JWT_SECRET = 'campuspulse-payments-test-secret';
const STUDENT = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'student@campuspulse.demo',
  role: 'STUDENT' as const,
};
const PARTICIPANT_ID = '33333333-3333-4333-8333-333333333333';
const EVENT_ID = '11111111-1111-4111-8111-111111111111';

function createSetup() {
  const participantsStore = new Map<string, ParticipantRecord>([
    [
      PARTICIPANT_ID,
      {
        id: PARTICIPANT_ID,
        eventId: EVENT_ID,
        userId: STUDENT.id,
        mealId: '44444444-4444-4444-8444-444444444444',
        status: 'SELECTED',
      },
    ],
  ]);

  const paymentsStore = new Map<string, PaymentRecord>();
  const provider = new SimulatedPaymentProvider();
  const initiateSpy = vi.spyOn(provider, 'initiateCharge');

  const participantsRepository: ParticipantsRepository = {
    async findById(id) {
      return participantsStore.get(id) ?? null;
    },
    async findByEventAndUser() {
      return null;
    },
    async registerIfMissing() {
      throw new Error('Not used');
    },
    async findApprovedMeal() {
      return null;
    },
    async selectMeal() {
      throw new Error('Not used');
    },
  };

  const paymentsRepository: PaymentsRepository = {
    async findById(id) {
      return paymentsStore.get(id) ?? null;
    },
    async findByIdempotencyKey(key) {
      for (const p of paymentsStore.values()) {
        if (p.idempotencyKey === key) return p;
      }
      return null;
    },
    async createPending(input) {
      for (const p of paymentsStore.values()) {
        if (p.idempotencyKey === input.idempotencyKey) {
          return { payment: p, created: false };
        }
      }
      const created: PaymentRecord = {
        id: randomUUID(),
        participantId: input.participantId,
        amount: input.amount,
        status: 'PENDING',
        idempotencyKey: input.idempotencyKey,
        providerRef: input.providerRef,
        isSimulated: true,
        createdAt: new Date(),
      };
      paymentsStore.set(created.id, created);
      return { payment: created, created: true };
    },
    async completePaymentTransaction({ paymentId, outcome }) {
      const payment = paymentsStore.get(paymentId);
      if (!payment) return null;
      const participant = participantsStore.get(payment.participantId);
      if (!participant) throw new Error('Participant missing');

      if (payment.status !== 'PENDING') {
        return {
          payment,
          participantStatus: participant.status,
          duplicateCallbackIgnored: true,
        };
      }

      const updatedPayment: PaymentRecord = { ...payment, status: outcome };
      paymentsStore.set(paymentId, updatedPayment);

      let nextParticipantStatus = participant.status;
      if (
        outcome === 'SUCCESS' &&
        (participant.status === 'REGISTERED' ||
          participant.status === 'SELECTED')
      ) {
        nextParticipantStatus = 'LOCKED';
        participantsStore.set(participant.id, {
          ...participant,
          status: 'LOCKED',
        });
      }

      return {
        payment: updatedPayment,
        participantStatus: nextParticipantStatus,
        duplicateCallbackIgnored: false,
      };
    },
  };

  const paymentsService = createPaymentsService({
    paymentsRepository,
    participantsRepository,
    paymentProvider: provider,
  });

  const app = createApp({
    corsOrigin: 'http://localhost:5173',
    checkDb: async () => undefined,
    paymentsRouter: createPaymentsRouter({
      paymentsService,
      jwtSecret: TEST_JWT_SECRET,
    }),
  });

  return { app, participantsStore, paymentsStore, initiateSpy };
}

async function withServer(
  app: Express,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected TCP server address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('SimulatedPaymentProvider scenarios', () => {
  it('defaults to SUCCESS and supports FAIL, TIMEOUT, rejecting invalid headers', async () => {
    expect(parseDemoScenario(undefined)).toBe('SUCCESS');
    expect(parseDemoScenario('fail')).toBe('FAIL');
    expect(parseDemoScenario('TIMEOUT')).toBe('TIMEOUT');
    expect(() => parseDemoScenario('UNKNOWN')).toThrow(
      /Invalid X-Demo-Scenario/,
    );

    const provider = new SimulatedPaymentProvider();
    const timeoutResult = await provider.initiateCharge({
      participantId: PARTICIPANT_ID,
      amount: 140,
      idempotencyKey: 'idem-timeout-1234',
      scenario: 'TIMEOUT',
    });
    expect(timeoutResult.status).toBe('PENDING');
    expect(timeoutResult.simulated).toBe(true);
    expect(timeoutResult.provider).toBe('SIMULATED_PAYMENT');
  });
});

describe('payments endpoints', () => {
  it('requires Idempotency-Key and replays the same payment without a second charge', async () => {
    const { app, paymentsStore, initiateSpy } = createSetup();
    const token = signAccessToken(STUDENT, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const missingKey = await fetch(`${baseUrl}/payments/initiate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ participantId: PARTICIPANT_ID, amount: 140 }),
      });
      expect(missingKey.status).toBe(400);
      expect(ApiErrorSchema.parse(await missingKey.json()).error.code).toBe(
        'IDEMPOTENCY_KEY_REQUIRED',
      );

      const firstRes = await fetch(`${baseUrl}/payments/initiate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': 'idem-key-order-001',
          'x-demo-scenario': 'TIMEOUT',
        },
        body: JSON.stringify({ participantId: PARTICIPANT_ID, amount: 140 }),
      });
      expect(firstRes.status).toBe(201);
      const first = PaymentResponseSchema.parse(await firstRes.json());
      expect(first.simulated).toBe(true);
      expect(first.provider).toBe('SIMULATED_PAYMENT');
      expect(first.payment.status).toBe('PENDING');
      expect(first.scenario).toBe('TIMEOUT');
      expect(first.idempotentReplay).toBe(false);

      // Replay with exact same Idempotency-Key
      const replayRes = await fetch(`${baseUrl}/payments/initiate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'idempotency-key': 'idem-key-order-001',
        },
        body: JSON.stringify({ participantId: PARTICIPANT_ID, amount: 140 }),
      });
      expect(replayRes.status).toBe(200);
      const replay = PaymentResponseSchema.parse(await replayRes.json());
      expect(replay.simulated).toBe(true);
      expect(replay.provider).toBe('SIMULATED_PAYMENT');
      expect(replay.payment.id).toBe(first.payment.id);
      expect(replay.idempotentReplay).toBe(true);
      expect(paymentsStore.size).toBe(1);
      expect(initiateSpy).toHaveBeenCalledTimes(1);

      // GET /payments/:id returns simulated: true + provider: SIMULATED
      const getRes = await fetch(`${baseUrl}/payments/${first.payment.id}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      expect(getRes.status).toBe(200);
      const fetched = PaymentResponseSchema.parse(await getRes.json());
      expect(fetched.simulated).toBe(true);
      expect(fetched.provider).toBe('SIMULATED_PAYMENT');
      expect(fetched.payment.id).toBe(first.payment.id);
    });
  });

  it('locks participant on SUCCESS callback and ignores duplicate callbacks', async () => {
    const { app, participantsStore } = createSetup();
    const token = signAccessToken(STUDENT, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const init = PaymentResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/payments/initiate`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
              'idempotency-key': 'idem-success-0001',
            },
            body: JSON.stringify({
              participantId: PARTICIPANT_ID,
              amount: 140,
            }),
          })
        ).json(),
      );

      const cb1 = PaymentResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/payments/simulate-callback`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              paymentId: init.payment.id,
              outcome: 'SUCCESS',
            }),
          })
        ).json(),
      );
      expect(cb1.simulated).toBe(true);
      expect(cb1.provider).toBe('SIMULATED_PAYMENT');
      expect(cb1.payment.status).toBe('SUCCESS');
      expect(cb1.participantStatus).toBe('LOCKED');
      expect(cb1.duplicateCallbackIgnored).toBe(false);
      expect(participantsStore.get(PARTICIPANT_ID)?.status).toBe('LOCKED');

      // Duplicate callback trying to flip outcome to FAILED must be ignored
      const cb2 = PaymentResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/payments/simulate-callback`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              paymentId: init.payment.id,
              outcome: 'FAILED',
            }),
          })
        ).json(),
      );
      expect(cb2.simulated).toBe(true);
      expect(cb2.provider).toBe('SIMULATED_PAYMENT');
      expect(cb2.duplicateCallbackIgnored).toBe(true);
      expect(cb2.payment.status).toBe('SUCCESS');
      expect(participantsStore.get(PARTICIPANT_ID)?.status).toBe('LOCKED');
    });
  });

  it('leaves participant unlocked when payment callback reports FAILED', async () => {
    const { app, participantsStore } = createSetup();
    const token = signAccessToken(STUDENT, TEST_JWT_SECRET);

    await withServer(app, async (baseUrl) => {
      const init = PaymentResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/payments/initiate`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
              'idempotency-key': 'idem-failure-0001',
              'x-demo-scenario': 'FAIL',
            },
            body: JSON.stringify({
              participantId: PARTICIPANT_ID,
              amount: 140,
            }),
          })
        ).json(),
      );
      expect(init.scenario).toBe('FAIL');
      expect(init.payment.status).toBe('PENDING');

      const failCb = PaymentResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/payments/simulate-callback`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              paymentId: init.payment.id,
              outcome: 'FAILED',
            }),
          })
        ).json(),
      );
      expect(failCb.simulated).toBe(true);
      expect(failCb.provider).toBe('SIMULATED_PAYMENT');
      expect(failCb.payment.status).toBe('FAILED');
      expect(failCb.participantStatus).toBe('SELECTED');
      expect(participantsStore.get(PARTICIPANT_ID)?.status).toBe('SELECTED');
    });
  });
});
