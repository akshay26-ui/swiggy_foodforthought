import {
  EventAnalyticsResponseSchema,
  IdParamSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { AnalyticsService } from './analytics.service.js';

export function createAnalyticsRouter(deps: {
  analyticsService: AnalyticsService;
  jwtSecret: string;
}): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.get(
    '/:id/analytics',
    requireAuth,
    requireRole('ORGANISER', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const payload = await deps.analyticsService.getEventAnalytics(
          req.auth,
          id,
        );
        res.status(200).json(EventAnalyticsResponseSchema.parse(payload));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
