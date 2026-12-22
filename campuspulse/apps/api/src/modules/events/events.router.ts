import {
  CreateEventRequestSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  IdParamSchema,
  LiveProgressUpdateSchema,
  PublicEventResponseSchema,
  PublicEventsListResponseSchema,
  PublishEventResponseSchema,
  ShareTokenParamSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { EventsService } from './events.service.js';

export interface EventsRouterDeps {
  eventsService: EventsService;
  jwtSecret: string;
}

export function createEventsRouter(deps: EventsRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/',
    requireAuth,
    requireRole('ORGANISER'),
    validate(CreateEventRequestSchema),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const input = CreateEventRequestSchema.parse(req.body);
        const created = await deps.eventsService.createEvent(req.auth, input);
        res.status(201).json(EventDetailResponseSchema.parse(created));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
      }
      const list = await deps.eventsService.listEvents(req.auth);
      res.status(200).json(EventListResponseSchema.parse(list));
    } catch (error: unknown) {
      next(error);
    }
  });

  router.get(
    '/:id',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const detail = await deps.eventsService.getEventById(req.auth, id);
        res.status(200).json(EventDetailResponseSchema.parse(detail));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:id/progress',
    requireAuth,
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const progress = await deps.eventsService.getEventProgress(
          req.auth,
          id,
        );
        res.status(200).json(LiveProgressUpdateSchema.parse(progress));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/:id/publish',
    requireAuth,
    requireRole('ORGANISER'),
    validate({ params: IdParamSchema }),
    async (req, res, next) => {
      try {
        if (!req.auth) {
          throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
        }
        const { id } = IdParamSchema.parse(req.params);
        const published = await deps.eventsService.publishEvent(req.auth, id);
        res.status(200).json(PublishEventResponseSchema.parse(published));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}

export function createPublicEventsRouter(deps: {
  eventsService: EventsService;
}): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const list = await deps.eventsService.listPublicEvents();
      res.status(200).json(PublicEventsListResponseSchema.parse(list));
    } catch (error: unknown) {
      next(error);
    }
  });

  router.get(
    '/:shareToken',
    validate({ params: ShareTokenParamSchema }),
    async (req, res, next) => {
      try {
        const { shareToken } = ShareTokenParamSchema.parse(req.params);
        const event =
          await deps.eventsService.getPublicEventByShareToken(shareToken);
        res.status(200).json(PublicEventResponseSchema.parse(event));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get(
    '/:shareToken/progress',
    validate({ params: ShareTokenParamSchema }),
    async (req, res, next) => {
      try {
        const { shareToken } = ShareTokenParamSchema.parse(req.params);
        const progress =
          await deps.eventsService.getPublicEventProgress(shareToken);
        res.status(200).json(LiveProgressUpdateSchema.parse(progress));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  return router;
}
