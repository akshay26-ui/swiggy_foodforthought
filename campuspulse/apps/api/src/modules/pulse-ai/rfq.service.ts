import {
  RfqPayloadSchema,
  SIMULATED_VENDOR_LABEL,
  type ApproveQuoteRequest,
  type ApproveQuoteResponse,
  type EventMenuResponse,
  type GetQuotesResponse,
  type NegotiateEventResponse,
  type QuoteMealsResponse,
  type RecommendationResponse,
  type RestaurantQuote,
  type RfqPayload,
  type RfqRecord,
  type RfqResponse,
  type UserRole,
} from '@campuspulse/shared';
import { generateSimulatedVendorBids } from '../../integrations/vendor-sim/index.js';
import { AppError } from '../../utils/errors.js';
import type {
  EventsRepository,
  EventWithDetails,
} from '../events/events.repository.js';
import { transition } from '../events/state-machine.js';
import { recommendWithLlm } from './llm.js';
import type {
  QuotesRepository,
  StoredQuoteRecord,
} from './quotes.repository.js';
import type { RfqRepository, StoredRfqRecord } from './rfq.repository.js';
import {
  scoreQuotesDeterministically,
  type ScoringQuoteInput,
} from './scoring.js';

export const DEFAULT_QUOTE_VALIDITY_HOURS = 24;

export interface RfqActor {
  id: string;
  role: UserRole;
}

export function buildRfqPayload(
  details: EventWithDetails,
  options?: { quoteValidityHours?: number },
): RfqPayload {
  const primarySlot = details.mealSlots[0]?.slot ?? 'DINNER';
  return RfqPayloadSchema.parse({
    eventName: details.event.name,
    targetParticipants: details.config.targetParticipants,
    budgetCeiling: details.config.budgetPerPerson,
    mealSlot: primarySlot,
    deliveryTime: details.config.deliveryTime,
    menuChoices: 3,
    vegSplit: details.config.vegNonvegSplit,
    packaging: 'sealed individual',
    receivingPoint: details.event.venue,
    quoteValidityHours:
      options?.quoteValidityHours ?? DEFAULT_QUOTE_VALIDITY_HOURS,
  });
}

function toRfqRecord(row: StoredRfqRecord): RfqRecord {
  return {
    id: row.id,
    eventId: row.eventId,
    payload: row.payload,
    isSimulated: true,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toRestaurantQuote(row: StoredQuoteRecord): RestaurantQuote {
  return {
    id: row.id,
    eventId: row.eventId,
    restaurantId: row.restaurantId,
    restaurantName: row.restaurantName,
    status: row.status,
    tierPrices: row.tierPrices,
    validUntil: row.validUntil.toISOString(),
    score: row.score !== null ? Number.parseFloat(row.score) : null,
    isSimulated: true,
    label: SIMULATED_VENDOR_LABEL,
    details: row.details,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface RfqService {
  generateForEvent(
    eventId: string,
    options?: { quoteValidityHours?: number },
  ): Promise<RfqRecord>;
  getByEventId(actor: RfqActor, eventId: string): Promise<RfqResponse>;
  getQuotesByEventId(
    actor: RfqActor,
    eventId: string,
  ): Promise<GetQuotesResponse>;
  getRecommendation(
    actor: RfqActor,
    eventId: string,
  ): Promise<RecommendationResponse>;
  approveQuote(
    actor: RfqActor,
    eventId: string,
    input: ApproveQuoteRequest,
    options?: { now?: Date },
  ): Promise<ApproveQuoteResponse>;
  getApprovedMenu(actor: RfqActor, eventId: string): Promise<EventMenuResponse>;
  getMealsForQuote(
    actor: RfqActor,
    eventId: string,
    quoteId: string,
  ): Promise<QuoteMealsResponse>;
  negotiate(
    actor: RfqActor,
    eventId: string,
    options?: { quoteValidityHours?: number },
  ): Promise<NegotiateEventResponse>;
}

export function createRfqService(deps: {
  rfqRepository: RfqRepository;
  quotesRepository: QuotesRepository;
  eventsRepository: EventsRepository;
  openAiApiKey?: string;
  fetchImpl?: typeof fetch;
}): RfqService {
  return {
    async generateForEvent(
      eventId: string,
      options?: { quoteValidityHours?: number },
    ): Promise<RfqRecord> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const payload = buildRfqPayload(details, options);
      const saved = await deps.rfqRepository.upsertByEventId(eventId, payload);
      return toRfqRecord(saved);
    },

    async getByEventId(actor: RfqActor, eventId: string): Promise<RfqResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = details.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (details.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view this RFQ',
        );
      }

      const stored = await deps.rfqRepository.findByEventId(eventId);
      if (!stored) {
        throw new AppError(
          404,
          'RFQ_NOT_FOUND',
          'No RFQ has been generated for this event yet',
        );
      }

      return {
        simulated: true,
        eventId,
        rfq: toRfqRecord(stored),
      };
    },

    async getQuotesByEventId(
      actor: RfqActor,
      eventId: string,
    ): Promise<GetQuotesResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = details.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (details.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view quotes for this event',
        );
      }

      const rows = await deps.quotesRepository.listByEventId(eventId);
      return {
        simulated: true,
        eventId,
        quotes: rows.map(toRestaurantQuote),
      };
    },

    async getRecommendation(
      actor: RfqActor,
      eventId: string,
    ): Promise<RecommendationResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = details.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (details.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view recommendations for this event',
        );
      }

      const storedRfq = await deps.rfqRepository.findByEventId(eventId);
      if (!storedRfq) {
        throw new AppError(
          404,
          'RFQ_NOT_FOUND',
          'No RFQ has been generated for this event yet',
        );
      }

      const quoteRows = await deps.quotesRepository.listByEventId(eventId);
      if (quoteRows.length === 0) {
        throw new AppError(
          404,
          'QUOTES_NOT_FOUND',
          'No vendor quotes available for this event yet',
        );
      }

      const metadataMap = await deps.quotesRepository.listRestaurantMetadata(
        quoteRows.map((row) => row.restaurantId),
      );

      const scoringInputs: ScoringQuoteInput[] = quoteRows.map((row) => {
        const meta = metadataMap.get(row.restaurantId);
        return {
          id: row.id,
          restaurantId: row.restaurantId,
          restaurantName: row.restaurantName,
          tierPrices: row.tierPrices,
          validUntil: row.validUntil,
          details: row.details,
          rating: meta?.rating ?? null,
          capacity: meta?.capacity ?? row.details?.capacity ?? 0,
          vegMealCount: meta?.vegMealCount ?? 0,
          nonVegMealCount: meta?.nonVegMealCount ?? 0,
        };
      });

      const { rankedQuotes, recommendation: deterministic } =
        scoreQuotesDeterministically(storedRfq.payload, scoringInputs);

      const { recommendation, source } = await recommendWithLlm({
        rfq: storedRfq.payload,
        rankedQuotes,
        deterministic,
        openAiApiKey: deps.openAiApiKey,
        fetchImpl: deps.fetchImpl,
      });

      return {
        simulated: true,
        eventId,
        source,
        rankedQuotes,
        ...recommendation,
      };
    },

    async approveQuote(
      actor: RfqActor,
      eventId: string,
      input: ApproveQuoteRequest,
      options?: { now?: Date },
    ): Promise<ApproveQuoteResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      if (details.event.organiserId !== actor.id) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Only the event organiser can approve a vendor quote',
        );
      }

      // Enforce state machine transition: NEGOTIATING -> LOCKING (409 otherwise)
      const nextStatus = transition(details.event.status, 'LOCKING');

      const quote = await deps.quotesRepository.findQuoteById(
        eventId,
        input.quoteId,
      );
      if (!quote) {
        throw new AppError(404, 'QUOTE_NOT_FOUND', 'Quote not found');
      }

      const now = options?.now ?? new Date();
      if (quote.validUntil.getTime() <= now.getTime()) {
        throw new AppError(
          409,
          'QUOTE_EXPIRED',
          'This vendor quote has expired and cannot be approved',
        );
      }

      const uniqueMealIds = [...new Set(input.approvedMealIds)];
      const validMealIds = await deps.quotesRepository.findRestaurantMealIds(
        quote.restaurantId,
        uniqueMealIds,
      );
      if (validMealIds.length !== uniqueMealIds.length) {
        throw new AppError(
          400,
          'INVALID_MEAL_SELECTION',
          'One or more selected meals do not belong to the approved restaurant',
        );
      }

      const accepted = await deps.quotesRepository.approveQuoteTransaction({
        eventId,
        quoteId: quote.id,
        restaurantId: quote.restaurantId,
        approvedMealIds: uniqueMealIds,
        actorId: actor.id,
        fromStatus: details.event.status,
      });

      return {
        eventId,
        eventStatus: nextStatus,
        approvedQuote: toRestaurantQuote(accepted),
      };
    },

    async getApprovedMenu(
      actor: RfqActor,
      eventId: string,
    ): Promise<EventMenuResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = details.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (details.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view this event menu',
        );
      }

      const items = await deps.quotesRepository.listApprovedMenu(eventId);
      return { eventId, items };
    },

    async getMealsForQuote(
      actor: RfqActor,
      eventId: string,
      quoteId: string,
    ): Promise<QuoteMealsResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = details.event.organiserId === actor.id;
      const isAdmin = actor.role === 'ADMIN';
      if (details.event.status === 'DRAFT' && !isOwner && !isAdmin) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to view meals for this quote',
        );
      }

      const quote = await deps.quotesRepository.findQuoteById(eventId, quoteId);
      if (!quote) {
        throw new AppError(404, 'QUOTE_NOT_FOUND', 'Quote not found');
      }

      const items = await deps.quotesRepository.listMealsByRestaurant(
        quote.restaurantId,
      );
      return {
        quoteId: quote.id,
        restaurantId: quote.restaurantId,
        meals: items,
      };
    },

    async negotiate(
      actor: RfqActor,
      eventId: string,
      options?: { quoteValidityHours?: number },
    ): Promise<NegotiateEventResponse> {
      const details = await deps.eventsRepository.findByIdWithDetails(eventId);
      if (!details) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const isOwner = details.event.organiserId === actor.id;
      if (!isOwner && actor.role !== 'ADMIN') {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Only the event organiser can start RFQ negotiation',
        );
      }

      let eventStatus = details.event.status;
      if (eventStatus !== 'NEGOTIATING') {
        const nextStatus = transition(eventStatus, 'NEGOTIATING');
        const updated = await deps.eventsRepository.transitionStatus({
          eventId: details.event.id,
          from: eventStatus,
          to: nextStatus,
          actorId: actor.id,
          action: 'EVENT_NEGOTIATION_STARTED',
        });
        eventStatus = updated.status;
      }

      const payload = buildRfqPayload(details, options);
      const savedRfq = await deps.rfqRepository.upsertByEventId(
        eventId,
        payload,
      );

      const restaurants = await deps.quotesRepository.listRestaurants(5);
      const generatedBids = generateSimulatedVendorBids(payload, restaurants);
      const storedQuotes = await deps.quotesRepository.replaceEventQuotes(
        eventId,
        generatedBids,
      );

      return {
        simulated: true,
        eventId,
        eventStatus,
        rfq: toRfqRecord(savedRfq),
        quotes: storedQuotes.map(toRestaurantQuote),
      };
    },
  };
}
