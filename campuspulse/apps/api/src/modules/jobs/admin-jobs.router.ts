import { DeadlineCheckJobResultSchema } from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';
import type { DeadlineCheckService } from './deadline-check.service.js';

export interface AdminJobsRouterDeps {
  deadlineCheckService: DeadlineCheckService;
  jwtSecret: string;
}

export function createAdminJobsRouter(deps: AdminJobsRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/jobs/run-deadline-check',
    requireAuth,
    requireRole('ADMIN'),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const result = await deps.deadlineCheckService.runDeadlineCheck(
          req.auth.id,
        );
        res.status(200).json(DeadlineCheckJobResultSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
