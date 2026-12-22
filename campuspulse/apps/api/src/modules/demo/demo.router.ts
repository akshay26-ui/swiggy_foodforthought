import {
  DemoFastForwardRequestSchema,
  DemoFastForwardResponseSchema,
  DemoResetResponseSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { DemoService } from './demo.service.js';

export interface DemoRouterDeps {
  demoService: DemoService;
  jwtSecret: string;
}

export function createDemoRouter(deps: DemoRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/demo/reset',
    requireAuth,
    requireRole('ADMIN'),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const result = await deps.demoService.resetDemo(req.auth.id);
        res.status(200).json(DemoResetResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/demo/fast-forward',
    requireAuth,
    requireRole('ADMIN'),
    validate(DemoFastForwardRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const input = DemoFastForwardRequestSchema.parse(req.body ?? {});
        const result = await deps.demoService.fastForward(req.auth.id, input);
        res.status(200).json(DemoFastForwardResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
