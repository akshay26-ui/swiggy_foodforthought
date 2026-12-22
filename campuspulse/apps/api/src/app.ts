import {
  DbHealthResponseSchema,
  HealthResponseSchema,
  type DbHealthResponse,
  type HealthResponse,
} from '@campuspulse/shared';
import cors from 'cors';
import express, { type Express, type Router } from 'express';
import {
  createErrorHandler,
  notFoundHandler,
} from './middleware/error-handler.js';
import { createHttpLoggerMiddleware } from './middleware/http-logger.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { logger, type Logger } from './utils/logger.js';

export interface AppDependencies {
  corsOrigin: string | string[];
  checkDb: () => Promise<void>;
  authRouter?: Router;
  eventsRouter?: Router;
  analyticsRouter?: Router;
  pulseAiRouter?: Router;
  eventParticipantsRouter?: Router;
  participantsRouter?: Router;
  paymentsRouter?: Router;
  ordersRouter?: Router;
  adminJobsRouter?: Router;
  demoRouter?: Router;
  passesRouter?: Router;
  pickupRouter?: Router;
  captainRouter?: Router;
  rescueRackRouter?: Router;
  pantryRouter?: Router;
  publicEventsRouter?: Router;
  log?: Logger;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  const log = deps.log ?? logger;

  app.use(requestIdMiddleware);
  app.use(createHttpLoggerMiddleware(log));
  app.use(cors({ origin: deps.corsOrigin, credentials: true }));
  app.use(express.json());

  app.get('/health', (_req, res) => {
    const payload: HealthResponse = HealthResponseSchema.parse({
      status: 'ok',
      service: 'campuspulse-api',
      timestamp: new Date().toISOString(),
    });
    res.status(200).json(payload);
  });

  app.get('/health/db', async (_req, res) => {
    try {
      await deps.checkDb();
      const payload: DbHealthResponse = DbHealthResponseSchema.parse({
        status: 'ok',
        service: 'campuspulse-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
      res.status(200).json(payload);
    } catch {
      const payload: DbHealthResponse = DbHealthResponseSchema.parse({
        status: 'error',
        service: 'campuspulse-api',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
        error: 'Database health check failed',
      });
      res.status(503).json(payload);
    }
  });

  if (deps.authRouter) {
    app.use('/auth', deps.authRouter);
  }
  if (deps.eventsRouter) {
    app.use('/events', deps.eventsRouter);
  }
  if (deps.analyticsRouter) {
    app.use('/events', deps.analyticsRouter);
  }
  if (deps.pulseAiRouter) {
    app.use('/events', deps.pulseAiRouter);
  }
  if (deps.ordersRouter) {
    app.use('/events', deps.ordersRouter);
  }
  if (deps.eventParticipantsRouter) {
    app.use('/events', deps.eventParticipantsRouter);
  }
  if (deps.participantsRouter) {
    app.use('/participants', deps.participantsRouter);
  }
  if (deps.paymentsRouter) {
    app.use('/payments', deps.paymentsRouter);
  }
  if (deps.publicEventsRouter) {
    app.use('/public/events', deps.publicEventsRouter);
  }
  if (deps.adminJobsRouter) {
    app.use('/admin', deps.adminJobsRouter);
  }
  if (deps.demoRouter) {
    app.use('/admin', deps.demoRouter);
  }
  if (deps.passesRouter) {
    app.use('/passes', deps.passesRouter);
  }
  if (deps.pickupRouter) {
    app.use('/pickup', deps.pickupRouter);
  }
  if (deps.captainRouter) {
    app.use('/captain', deps.captainRouter);
  }
  if (deps.rescueRackRouter) {
    app.use('/rescue-rack', deps.rescueRackRouter);
  }
  if (deps.pantryRouter) {
    app.use('/pantry', deps.pantryRouter);
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(log));

  return app;
}
