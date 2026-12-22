import {
  AutoOrderTriggerResponseSchema,
  IdParamSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { AutoOrderService } from './auto-order.service.js';

export interface OrdersRouterDeps {
  autoOrderService: AutoOrderService;
  jwtSecret: string;
}

export function createOrdersRouter(deps: OrdersRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/:id/trigger-order',
    requireAuth,
    requireRole('ORGANISER', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.autoOrderService.triggerManualOrder({
          eventId: id,
          actorId: req.auth.id,
          actorRole: req.auth.role,
        });

        if (!result.triggered && !result.duplicate) {
          const failedChecks = result.validationReport
            .filter((item) => !item.passed)
            .map((item) => item.check);
          throw new AppError(
            409,
            'AUTO_ORDER_VALIDATION_FAILED',
            `Auto-order validation failed: ${failedChecks.join(', ')}`,
            {
              simulated: true,
              eventStatus: result.eventStatus,
              validationReport: result.validationReport,
            },
          );
        }

        res.status(200).json(AutoOrderTriggerResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
