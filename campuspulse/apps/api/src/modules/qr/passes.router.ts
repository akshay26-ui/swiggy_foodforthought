import {
  MyPassQuerySchema,
  MyPassResponseSchema,
  RegeneratePassRequestSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { PickupPassService } from './passes.service.js';

export interface PassesRouterDeps {
  pickupPassService: PickupPassService;
  jwtSecret: string;
}

export function createPassesRouter(deps: PassesRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.get(
    '/me',
    requireAuth,
    validate({ query: MyPassQuerySchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const query = MyPassQuerySchema.parse(req.query);
        const result = await deps.pickupPassService.getMyPass({
          userId: req.auth.id,
          eventId: query.eventId,
        });
        res.status(200).json(MyPassResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/regenerate',
    requireAuth,
    validate(RegeneratePassRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const body = RegeneratePassRequestSchema.parse(req.body);
        const result = await deps.pickupPassService.regenerateMyPass({
          userId: req.auth.id,
          eventId: body.eventId,
        });
        res.status(200).json(MyPassResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
