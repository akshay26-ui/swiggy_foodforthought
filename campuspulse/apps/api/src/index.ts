import { createServer } from 'node:http';
import { createApp } from './app.js';
import {
  checkDatabaseConnection,
  closeDatabaseConnection,
  db,
} from './db/client.js';
import { parseAllowedOrigins, parseEnv } from './env.js';
import { SimulatedInstamartAdapter } from './integrations/instamart/index.js';
import { SimulatedPaymentProvider } from './integrations/payment/index.js';
import { SimulatedSwiggyAdapter } from './integrations/swiggy/index.js';
import {
  createAnalyticsRouter,
  createAnalyticsService,
  createDrizzleAnalyticsRepository,
} from './modules/analytics/index.js';
import {
  createAuthRouter,
  createAuthService,
  createDrizzleAuthRepository,
} from './modules/auth/index.js';
import {
  createCaptainRouter,
  createCaptainService,
  createDrizzleCaptainRepository,
} from './modules/captain/index.js';
import {
  createDemoRouter,
  createDemoService,
  createDrizzleDemoRepository,
} from './modules/demo/index.js';
import {
  createDrizzleEventsRepository,
  createEventsRouter,
  createEventsService,
  createPublicEventsRouter,
} from './modules/events/index.js';
import {
  createAdminJobsRouter,
  createDeadlineCheckService,
  createDrizzleDeadlineCheckRepository,
  startDeadlineCheckScheduler,
} from './modules/jobs/index.js';
import {
  createAutoOrderService,
  createDrizzleAutoOrderRepository,
  createOrdersRouter,
} from './modules/orders/index.js';
import {
  createDrizzlePantryRepository,
  createPantryRouter,
  createPantryService,
} from './modules/pantry/index.js';
import {
  createDrizzleLockRepository,
  createDrizzleParticipantsRepository,
  createEventParticipantsRouter,
  createLockService,
  createParticipantsRouter,
  createParticipantsService,
} from './modules/participants/index.js';
import {
  createDrizzlePaymentsRepository,
  createPaymentsRouter,
  createPaymentsService,
} from './modules/payments/index.js';
import {
  createDrizzleQuotesRepository,
  createDrizzleRfqRepository,
  createPulseAiRouter,
  createRfqService,
} from './modules/pulse-ai/index.js';
import {
  createDrizzlePassesRepository,
  createDrizzleScanRepository,
  createPassesRouter,
  createPickupPassService,
  createPickupRouter,
  createScanPickupService,
} from './modules/qr/index.js';
import {
  createDrizzleRescueRackRepository,
  createRescueRackRouter,
  createRescueRackService,
} from './modules/rescue-rack/index.js';
import { createLiveSocketServer } from './sockets/index.js';
import { createDomainEventBus } from './utils/event-bus.js';
import { logger } from './utils/logger.js';

const env = parseEnv(process.env);
const corsOrigins = parseAllowedOrigins(env.CORS_ORIGIN);
const socketOrigins = parseAllowedOrigins(env.SOCKET_ORIGIN ?? env.CORS_ORIGIN);

const authRepository = createDrizzleAuthRepository(db);
const authService = createAuthService({
  repository: authRepository,
  jwtSecret: env.JWT_SECRET,
});
const authRouter = createAuthRouter({
  authService,
  jwtSecret: env.JWT_SECRET,
});

const eventsRepository = createDrizzleEventsRepository(db);
const rfqRepository = createDrizzleRfqRepository(db);
const quotesRepository = createDrizzleQuotesRepository(db);
const rfqService = createRfqService({
  rfqRepository,
  quotesRepository,
  eventsRepository,
  openAiApiKey: env.OPENAI_API_KEY,
});

const eventsService = createEventsService({
  repository: eventsRepository,
  onEventPublished: async (eventId) => {
    await rfqService.generateForEvent(eventId);
  },
});

const participantsRepository = createDrizzleParticipantsRepository(db);
const participantsService = createParticipantsService({
  participantsRepository,
  eventsRepository,
});

const eventBus = createDomainEventBus();
const lockRepository = createDrizzleLockRepository(db);
const lockService = createLockService({ lockRepository, eventBus });

const passesRepository = createDrizzlePassesRepository(db);
const pickupPassService = createPickupPassService({
  repository: passesRepository,
  qrSecret: env.QR_SECRET ?? env.JWT_SECRET,
});
const scanRepository = createDrizzleScanRepository(db);
const scanPickupService = createScanPickupService({
  repository: scanRepository,
  qrSecret: env.QR_SECRET ?? env.JWT_SECRET,
});
const captainRepository = createDrizzleCaptainRepository(db);
const captainService = createCaptainService({
  repository: captainRepository,
});
const rescueRackRepository = createDrizzleRescueRackRepository(db);
const rescueRackService = createRescueRackService({
  repository: rescueRackRepository,
});
const instamartAdapter = new SimulatedInstamartAdapter();
const pantryRepository = createDrizzlePantryRepository(db);
const pantryService = createPantryService({
  repository: pantryRepository,
  instamartAdapter,
  onLowStock: (event) => {
    liveSocketServer.emitPantryLowStock(event);
  },
});

const swiggyAdapter = new SimulatedSwiggyAdapter();
const autoOrderRepository = createDrizzleAutoOrderRepository(db);
const autoOrderService = createAutoOrderService({
  repository: autoOrderRepository,
  swiggyAdapter,
  onBatchUpdate: (update) => {
    liveSocketServer.emitBatchUpdate(update);
  },
  onOrderPlaced: async ({ eventId, actorId }) => {
    await pickupPassService.issuePassesForEvent({ eventId, actorId });
  },
});
const deadlineCheckRepository = createDrizzleDeadlineCheckRepository(db);
const deadlineCheckService = createDeadlineCheckService({
  repository: deadlineCheckRepository,
  autoOrderService,
});
const demoRepository = createDrizzleDemoRepository(db);
const demoService = createDemoService({
  repository: demoRepository,
  autoOrderService,
  onProgressUpdate: (update) => {
    liveSocketServer.emitProgressUpdate(update);
  },
});
const deadlineCheckScheduler = startDeadlineCheckScheduler({
  service: deadlineCheckService,
});
eventBus.onParticipantLocked((payload) => {
  void autoOrderService.handleParticipantLocked(payload).catch((err) => {
    logger.error(
      { err, eventId: payload.eventId },
      'Auto-order handler failed for participant.locked',
    );
  });
  void pickupPassService
    .issuePassForParticipant({
      participantId: payload.participantId,
      eventId: payload.eventId,
      actorId: payload.userId,
    })
    .catch((err) => {
      logger.error(
        {
          err,
          eventId: payload.eventId,
          participantId: payload.participantId,
        },
        'Pickup pass issuance failed for participant.locked',
      );
    });
});

const paymentProvider = new SimulatedPaymentProvider();
const paymentsRepository = createDrizzlePaymentsRepository(db);
const paymentsService = createPaymentsService({
  paymentsRepository,
  participantsRepository,
  paymentProvider,
  lockService,
});

const eventsRouter = createEventsRouter({
  eventsService,
  jwtSecret: env.JWT_SECRET,
});
const analyticsRepository = createDrizzleAnalyticsRepository(db);
const analyticsService = createAnalyticsService({
  repository: analyticsRepository,
});
const analyticsRouter = createAnalyticsRouter({
  analyticsService,
  jwtSecret: env.JWT_SECRET,
});
const pulseAiRouter = createPulseAiRouter({
  rfqService,
  jwtSecret: env.JWT_SECRET,
});
const eventParticipantsRouter = createEventParticipantsRouter({
  participantsService,
  jwtSecret: env.JWT_SECRET,
});
const participantsRouter = createParticipantsRouter({
  participantsService,
  jwtSecret: env.JWT_SECRET,
});
const paymentsRouter = createPaymentsRouter({
  paymentsService,
  jwtSecret: env.JWT_SECRET,
});
const ordersRouter = createOrdersRouter({
  autoOrderService,
  jwtSecret: env.JWT_SECRET,
});
const adminJobsRouter = createAdminJobsRouter({
  deadlineCheckService,
  jwtSecret: env.JWT_SECRET,
});
const demoRouter = createDemoRouter({
  demoService,
  jwtSecret: env.JWT_SECRET,
});
const passesRouter = createPassesRouter({
  pickupPassService,
  jwtSecret: env.JWT_SECRET,
});
const pickupRouter = createPickupRouter({
  scanPickupService,
  jwtSecret: env.JWT_SECRET,
});
const captainRouter = createCaptainRouter({
  captainService,
  jwtSecret: env.JWT_SECRET,
});
const rescueRackRouter = createRescueRackRouter({
  rescueRackService,
  jwtSecret: env.JWT_SECRET,
});
const pantryRouter = createPantryRouter({
  pantryService,
  jwtSecret: env.JWT_SECRET,
});
const publicEventsRouter = createPublicEventsRouter({ eventsService });

const app = createApp({
  corsOrigin: corsOrigins,
  checkDb: checkDatabaseConnection,
  authRouter,
  eventsRouter,
  analyticsRouter,
  pulseAiRouter,
  ordersRouter,
  adminJobsRouter,
  demoRouter,
  passesRouter,
  pickupRouter,
  captainRouter,
  rescueRackRouter,
  pantryRouter,
  eventParticipantsRouter,
  participantsRouter,
  paymentsRouter,
  publicEventsRouter,
});

const httpServer = createServer(app);
const liveSocketServer = createLiveSocketServer({
  httpServer,
  corsOrigin: socketOrigins,
  jwtSecret: env.JWT_SECRET,
  eventsRepository,
  eventBus,
});

httpServer.listen(env.PORT, () => {
  console.log(
    `[campuspulse-api] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
});

const shutdown = (): void => {
  deadlineCheckScheduler.stop();
  swiggyAdapter.dispose();
  void liveSocketServer.close().finally(() => {
    httpServer.close(() => {
      void closeDatabaseConnection().finally(() => {
        process.exit(0);
      });
    });
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
