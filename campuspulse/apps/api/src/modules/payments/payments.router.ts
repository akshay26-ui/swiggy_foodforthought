import {
  IdParamSchema,
  InitiatePaymentRequestSchema,
  PaymentCallbackRequestSchema,
  PaymentResponseSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import {
  DEMO_SCENARIO_HEADER,
  parseDemoScenario,
} from '../../integrations/payment/index.js';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { PaymentsService } from './payments.service.js';

export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

export interface PaymentsRouterDeps {
  paymentsService: PaymentsService;
  jwtSecret: string;
}

export function createPaymentsRouter(deps: PaymentsRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/initiate',
    requireAuth,
    validate(InitiatePaymentRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const input = InitiatePaymentRequestSchema.parse(req.body);
        const idempotencyKey = req.header(IDEMPOTENCY_KEY_HEADER);
        const scenario = parseDemoScenario(req.header(DEMO_SCENARIO_HEADER));

        const { response, created } = await deps.paymentsService.initiate(
          req.auth,
          input,
          { idempotencyKey, scenario },
        );

        res
          .status(created ? 201 : 200)
          .json(PaymentResponseSchema.parse(response));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/simulate-callback',
    requireAuth,
    validate(PaymentCallbackRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const input = PaymentCallbackRequestSchema.parse(req.body);
        const response = await deps.paymentsService.simulateCallback(
          req.auth,
          input,
        );
        res.status(200).json(PaymentResponseSchema.parse(response));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const response = await deps.paymentsService.getById(req.auth, id);
        res.status(200).json(PaymentResponseSchema.parse(response));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
