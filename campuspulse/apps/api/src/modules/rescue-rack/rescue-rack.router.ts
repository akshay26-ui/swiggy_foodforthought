import {
  DisposeRescueItemRequestSchema,
  EvaluateRescueChecklistRequestSchema,
  GenerateRescueItemsResponseSchema,
  IdParamSchema,
  RescueActionResponseSchema,
  RescueItemsListResponseSchema,
  UuidSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { RescueRackService } from './rescue-rack.service.js';

const EventIdParamSchema = z.object({
  eventId: UuidSchema,
});

const ListQuerySchema = z.object({
  eventId: UuidSchema.optional(),
});

export interface RescueRackRouterDeps {
  rescueRackService: RescueRackService;
  jwtSecret: string;
}

export function createRescueRackRouter(deps: RescueRackRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.get(
    '/items',
    requireAuth,
    validate({ query: ListQuerySchema }),
    async (req, res, next) => {
      try {
        const query = ListQuerySchema.parse(req.query);
        const result = await deps.rescueRackService.listItems({
          eventId: query.eventId,
        });
        res.status(200).json(RescueItemsListResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/events/:eventId/generate',
    requireAuth,
    requireRole('ADMIN', 'ORGANISER', 'CAPTAIN'),
    validate({ params: EventIdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { eventId } = EventIdParamSchema.parse(req.params);
        const result = await deps.rescueRackService.generateForEvent({
          eventId,
          actorId: req.auth.id,
        });
        res.status(200).json(GenerateRescueItemsResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/items/:id/checklist',
    requireAuth,
    requireRole('ORGANISER', 'CAPTAIN', 'ADMIN'),
    validate({
      params: IdParamSchema,
      body: EvaluateRescueChecklistRequestSchema,
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const checklist = EvaluateRescueChecklistRequestSchema.parse(req.body);
        const result = await deps.rescueRackService.evaluateChecklist({
          itemId: id,
          actorId: req.auth.id,
          actorRole: req.auth.role,
          checklist,
        });
        res.status(200).json(RescueActionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/items/:id/claim',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.rescueRackService.claimItem({
          itemId: id,
          actorId: req.auth.id,
        });
        res.status(200).json(RescueActionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/items/:id/dispose',
    requireAuth,
    requireRole('ORGANISER', 'CAPTAIN', 'ADMIN'),
    validate({
      params: IdParamSchema,
      body: DisposeRescueItemRequestSchema,
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const body = DisposeRescueItemRequestSchema.parse(req.body);
        const result = await deps.rescueRackService.disposeItem({
          itemId: id,
          actorId: req.auth.id,
          reason: body.reason,
        });
        res.status(200).json(RescueActionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
