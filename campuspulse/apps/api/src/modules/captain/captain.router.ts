import {
  CaptainEventDetailResponseSchema,
  CaptainEventsListResponseSchema,
  CaptainReconciliationResponseSchema,
  CloseShiftResponseSchema,
  IdParamSchema,
  MarkBatchReceivedRequestSchema,
  MarkBatchReceivedResponseSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { CaptainService } from './captain.service.js';

export interface CaptainRouterDeps {
  captainService: CaptainService;
  jwtSecret: string;
}

export function createCaptainRouter(deps: CaptainRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.get(
    '/events',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const list = await deps.captainService.listAssignedEvents(req.auth);
        res.status(200).json(CaptainEventsListResponseSchema.parse(list));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/events/:id',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const detail = await deps.captainService.getEventDetail(req.auth, id);
        res.status(200).json(CaptainEventDetailResponseSchema.parse(detail));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/events/:id/receive',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema, body: MarkBatchReceivedRequestSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const body = MarkBatchReceivedRequestSchema.parse(req.body);
        const result = await deps.captainService.markBatchReceived(
          req.auth,
          id,
          body,
        );
        res.status(200).json(MarkBatchReceivedResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/events/:id/reconciliation',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.captainService.getReconciliation(
          req.auth,
          id,
        );
        res.status(200).json(CaptainReconciliationResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/events/:id/close-shift',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.captainService.closeShift(req.auth, id);
        res.status(200).json(CloseShiftResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/events/:id/export.csv',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const { filename, csv } =
          await deps.captainService.exportManifestAndPickupsCsv(req.auth, id);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${filename}"`,
        );
        res.status(200).send(csv);
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/events/:id/reconciliation',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.captainService.getReconciliation(
          req.auth,
          id,
        );
        res.status(200).json(CaptainReconciliationResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/events/:id/close-shift',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.captainService.closeShift(req.auth, id);
        res.status(200).json(CloseShiftResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/events/:id/export.csv',
    requireAuth,
    requireRole('CAPTAIN', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const { filename, csv } =
          await deps.captainService.exportManifestAndPickupsCsv(req.auth, id);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${filename}"`,
        );
        res.status(200).send(csv);
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
