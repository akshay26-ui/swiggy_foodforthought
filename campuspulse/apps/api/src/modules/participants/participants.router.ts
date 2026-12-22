import {
  IdParamSchema,
  MyParticipantResponseSchema,
  RegisterParticipantResponseSchema,
  SelectMealRequestSchema,
  SelectMealResponseSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { ParticipantsService } from './participants.service.js';

export interface ParticipantsRouterDeps {
  participantsService: ParticipantsService;
  jwtSecret: string;
}

export function createEventParticipantsRouter(
  deps: ParticipantsRouterDeps,
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/:id/register',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.participantsService.register(req.auth, id);
        res.status(200).json(RegisterParticipantResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/my-participant',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.participantsService.getMyParticipant(
          req.auth,
          id,
        );
        res.status(200).json(MyParticipantResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}

export function createParticipantsRouter(deps: ParticipantsRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/:id/select-meal',
    requireAuth,
    validate({ params: IdParamSchema, body: SelectMealRequestSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const input = SelectMealRequestSchema.parse(req.body);
        const result = await deps.participantsService.selectMeal(
          req.auth,
          id,
          input,
        );
        res.status(200).json(SelectMealResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
