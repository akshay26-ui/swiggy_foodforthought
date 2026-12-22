import type {
  DemoPaymentScenario,
  InitiatePaymentRequest,
  Payment,
  PaymentCallbackRequest,
  PaymentResponse,
  UserRole,
} from '@campuspulse/shared';
import type { PaymentProvider } from '../../integrations/payment/index.js';
import { AppError } from '../../utils/errors.js';
import type { LockService } from '../participants/lock.service.js';
import type { ParticipantsRepository } from '../participants/participants.repository.js';
import type {
  PaymentRecord,
  PaymentsRepository,
} from './payments.repository.js';

export interface PaymentsActor {
  id: string;
  role: UserRole;
}

function toPaymentDto(record: PaymentRecord): Payment {
  return {
    id: record.id,
    participantId: record.participantId,
    amount: record.amount,
    status: record.status,
    idempotencyKey: record.idempotencyKey,
    providerRef: record.providerRef,
    isSimulated: true,
    createdAt: record.createdAt.toISOString(),
  };
}

export interface PaymentsService {
  initiate(
    actor: PaymentsActor,
    input: InitiatePaymentRequest,
    options: { idempotencyKey?: string; scenario: DemoPaymentScenario },
  ): Promise<{ response: PaymentResponse; created: boolean }>;
  simulateCallback(
    actor: PaymentsActor,
    input: PaymentCallbackRequest,
  ): Promise<PaymentResponse>;
  getById(actor: PaymentsActor, paymentId: string): Promise<PaymentResponse>;
}

export function createPaymentsService(deps: {
  paymentsRepository: PaymentsRepository;
  participantsRepository: ParticipantsRepository;
  paymentProvider: PaymentProvider;
  lockService?: LockService;
}): PaymentsService {
  return {
    async initiate(
      actor: PaymentsActor,
      input: InitiatePaymentRequest,
      options: { idempotencyKey?: string; scenario: DemoPaymentScenario },
    ): Promise<{ response: PaymentResponse; created: boolean }> {
      const idempotencyKey = options.idempotencyKey?.trim();
      if (
        !idempotencyKey ||
        idempotencyKey.length < 8 ||
        idempotencyKey.length > 128
      ) {
        throw new AppError(
          400,
          'IDEMPOTENCY_KEY_REQUIRED',
          'Idempotency-Key header is required (8–128 characters)',
        );
      }

      const participant = await deps.participantsRepository.findById(
        input.participantId,
      );
      if (!participant) {
        throw new AppError(
          404,
          'PARTICIPANT_NOT_FOUND',
          'Participant not found',
        );
      }

      if (participant.userId !== actor.id && actor.role !== 'ADMIN') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You can only initiate payment for your own registration',
        );
      }

      // Fast-path idempotency replay before charging the provider again
      const existing =
        await deps.paymentsRepository.findByIdempotencyKey(idempotencyKey);
      if (existing) {
        return {
          created: false,
          response: {
            simulated: true,
            provider: 'SIMULATED_PAYMENT',
            payment: toPaymentDto(existing),
            scenario: options.scenario,
            idempotentReplay: true,
            participantStatus: participant.status,
          },
        };
      }

      const charge = await deps.paymentProvider.initiateCharge({
        participantId: input.participantId,
        amount: input.amount,
        idempotencyKey,
        scenario: options.scenario,
      });

      const { payment, created } = await deps.paymentsRepository.createPending({
        participantId: input.participantId,
        amount: input.amount,
        idempotencyKey,
        providerRef: charge.providerRef,
      });

      return {
        created,
        response: {
          simulated: true,
          provider: 'SIMULATED_PAYMENT',
          payment: toPaymentDto(payment),
          scenario: options.scenario,
          idempotentReplay: !created,
          participantStatus: participant.status,
        },
      };
    },

    async simulateCallback(
      actor: PaymentsActor,
      input: PaymentCallbackRequest,
    ): Promise<PaymentResponse> {
      const result = await deps.paymentsRepository.completePaymentTransaction({
        paymentId: input.paymentId,
        outcome: input.outcome,
        actorId: actor.id,
      });

      if (!result) {
        throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
      }

      let participantStatus = result.participantStatus;
      if (
        !result.duplicateCallbackIgnored &&
        result.payment.status === 'SUCCESS' &&
        deps.lockService
      ) {
        const lockOutcome = await deps.lockService.lockFromPayment({
          participantId: result.payment.participantId,
          paymentId: result.payment.id,
          actorId: actor.id,
        });
        participantStatus = lockOutcome.participantStatus;
      }

      return {
        simulated: true,
        provider: 'SIMULATED_PAYMENT',
        payment: toPaymentDto(result.payment),
        duplicateCallbackIgnored: result.duplicateCallbackIgnored,
        participantStatus,
      };
    },

    async getById(
      actor: PaymentsActor,
      paymentId: string,
    ): Promise<PaymentResponse> {
      const payment = await deps.paymentsRepository.findById(paymentId);
      if (!payment) {
        throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
      }

      const participant = await deps.participantsRepository.findById(
        payment.participantId,
      );
      if (
        participant &&
        participant.userId !== actor.id &&
        actor.role !== 'ORGANISER' &&
        actor.role !== 'ADMIN'
      ) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view this payment',
        );
      }

      return {
        simulated: true,
        provider: 'SIMULATED_PAYMENT',
        payment: toPaymentDto(payment),
        participantStatus: participant?.status,
      };
    },
  };
}
