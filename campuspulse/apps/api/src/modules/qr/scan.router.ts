import {
  ScanPickupRequestSchema,
  ScanPickupResponseSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { ScanPickupService } from './scan.service.js';

export interface ScanRouterDeps {
  scanPickupService: ScanPickupService;
  jwtSecret: string;
}

export function createPickupRouter(deps: ScanRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/scan',
    requireAuth,
    requireRole('CAPTAIN'),
    validate(ScanPickupRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const body = ScanPickupRequestSchema.parse(req.body);
        const result = await deps.scanPickupService.scanPass({
          eventId: body.eventId,
          token: body.token,
          captainId: req.auth.id,
        });
        res.status(200).json(ScanPickupResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
