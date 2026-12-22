import {
  ApproveQuoteRequestSchema,
  ApproveQuoteResponseSchema,
  EventMenuResponseSchema,
  GetQuotesResponseSchema,
  IdParamSchema,
  NegotiateEventResponseSchema,
  QuoteMealsResponseSchema,
  RecommendationResponseSchema,
  RfqResponseSchema,
  UuidSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { z } from 'zod';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { RfqService } from './rfq.service.js';

export interface PulseAiRouterDeps {
  rfqService: RfqService;
  jwtSecret: string;
}

export function createPulseAiRouter(deps: PulseAiRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/:id/negotiate',
    requireAuth,
    requireRole('ORGANISER', 'ADMIN'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.rfqService.negotiate(req.auth, id);
        res.status(200).json(NegotiateEventResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/rfq',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.rfqService.getByEventId(req.auth, id);
        res.status(200).json(RfqResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/quotes',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.rfqService.getQuotesByEventId(req.auth, id);
        res.status(200).json(GetQuotesResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/recommendation',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.rfqService.getRecommendation(req.auth, id);
        res.status(200).json(RecommendationResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/:id/approve-quote',
    requireAuth,
    requireRole('ORGANISER'),
    validate({ params: IdParamSchema, body: ApproveQuoteRequestSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const input = ApproveQuoteRequestSchema.parse(req.body);
        const result = await deps.rfqService.approveQuote(req.auth, id, input);
        res.status(200).json(ApproveQuoteResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/quotes/:quoteId/meals',
    requireAuth,
    validate({
      params: z.object({ id: UuidSchema, quoteId: UuidSchema }),
    }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id, quoteId } = z
          .object({ id: UuidSchema, quoteId: UuidSchema })
          .parse(req.params);
        const result = await deps.rfqService.getMealsForQuote(
          req.auth,
          id,
          quoteId,
        );
        res.status(200).json(QuoteMealsResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/menu',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const result = await deps.rfqService.getApprovedMenu(req.auth, id);
        res.status(200).json(EventMenuResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
