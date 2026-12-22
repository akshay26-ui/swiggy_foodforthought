import {
  CreatePantryItemRequestSchema,
  InstamartCheckoutRequestSchema,
  InstamartCheckoutResponseSchema,
  PantryConsumptionResponseSchema,
  PantryGroupResponseSchema,
  PantryGroupsListResponseSchema,
  PantryItemActionResponseSchema,
  PantrySuggestionResponseSchema,
  ReconcileShelfStableSurplusRequestSchema,
  RecordPantryConsumptionRequestSchema,
  UpdatePantryItemRequestSchema,
  UuidSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { PantryService } from './pantry.service.js';

const GroupIdParamSchema = z.object({
  groupId: UuidSchema,
});

const GroupItemParamsSchema = z.object({
  groupId: UuidSchema,
  itemId: UuidSchema,
});

export interface PantryRouterDeps {
  pantryService: PantryService;
  jwtSecret: string;
}

export function createPantryRouter(deps: PantryRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.get('/groups', requireAuth, async (_req, res, next) => {
    try {
      const list = await deps.pantryService.listGroups();
      res.status(200).json(PantryGroupsListResponseSchema.parse(list));
    } catch (error: unknown) {
      next(error);
    }
  });

  router.get(
    '/:groupId',
    requireAuth,
    validate({ params: GroupIdParamSchema }),
    async (req, res, next) => {
      try {
        const { groupId } = GroupIdParamSchema.parse(req.params);
        const group = await deps.pantryService.getGroup(groupId);
        res.status(200).json(PantryGroupResponseSchema.parse(group));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/:groupId/items',
    requireAuth,
    requireRole('PANTRY_MANAGER', 'ADMIN'),
    validate({
      params: GroupIdParamSchema,
      body: CreatePantryItemRequestSchema,
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { groupId } = GroupIdParamSchema.parse(req.params);
        const body = CreatePantryItemRequestSchema.parse(req.body);
        const result = await deps.pantryService.createItem({
          groupId,
          body,
          actorId: req.auth.id,
        });
        res.status(201).json(PantryItemActionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.patch(
    '/:groupId/items/:itemId',
    requireAuth,
    requireRole('PANTRY_MANAGER', 'ADMIN'),
    validate({
      params: GroupItemParamsSchema,
      body: UpdatePantryItemRequestSchema,
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { groupId, itemId } = GroupItemParamsSchema.parse(req.params);
        const body = UpdatePantryItemRequestSchema.parse(req.body);
        const result = await deps.pantryService.updateItem({
          groupId,
          itemId,
          body,
          actorId: req.auth.id,
        });
        res.status(200).json(PantryItemActionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.delete(
    '/:groupId/items/:itemId',
    requireAuth,
    requireRole('PANTRY_MANAGER', 'ADMIN'),
    validate({ params: GroupItemParamsSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { groupId, itemId } = GroupItemParamsSchema.parse(req.params);
        await deps.pantryService.deleteItem({
          groupId,
          itemId,
          actorId: req.auth.id,
        });
        res.status(204).send();
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:groupId/suggestions',
    requireAuth,
    validate({ params: GroupIdParamSchema }),
    async (req, res, next) => {
      try {
        const { groupId } = GroupIdParamSchema.parse(req.params);
        const result = await deps.pantryService.getSuggestedBasket(groupId);
        res.status(200).json(PantrySuggestionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/:groupId/instamart-checkout',
    requireAuth,
    requireRole('PANTRY_MANAGER', 'ADMIN'),
    validate({
      params: GroupIdParamSchema,
      body: InstamartCheckoutRequestSchema,
    }),
    async (req, res, next) => {
      try {
        const { groupId } = GroupIdParamSchema.parse(req.params);
        const body = InstamartCheckoutRequestSchema.parse(req.body);
        const result = await deps.pantryService.checkoutWithInstamart(
          groupId,
          body,
        );
        res.status(200).json(InstamartCheckoutResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/:groupId/reconcile-surplus',
    requireAuth,
    requireRole('PANTRY_MANAGER', 'ADMIN'),
    validate({
      params: GroupIdParamSchema,
      body: ReconcileShelfStableSurplusRequestSchema,
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { groupId } = GroupIdParamSchema.parse(req.params);
        const body = ReconcileShelfStableSurplusRequestSchema.parse(req.body);
        const result = await deps.pantryService.reconcileShelfStableSurplus({
          groupId,
          body,
          actorId: req.auth.id,
        });
        res.status(200).json(PantryItemActionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/:groupId/consumption',
    requireAuth,
    requireRole('PANTRY_MANAGER', 'ADMIN'),
    validate({
      params: GroupIdParamSchema,
      body: RecordPantryConsumptionRequestSchema,
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { groupId } = GroupIdParamSchema.parse(req.params);
        const body = RecordPantryConsumptionRequestSchema.parse(req.body);
        const result = await deps.pantryService.recordConsumption({
          groupId,
          body,
          actorId: req.auth.id,
        });
        res.status(200).json(PantryConsumptionResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
