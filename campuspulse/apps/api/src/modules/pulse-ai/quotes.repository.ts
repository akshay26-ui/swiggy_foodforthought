import type {
  EventStatus,
  MenuMealItem,
  QuoteStatus,
  TierPrice,
  VendorBidDetails,
} from '@campuspulse/shared';
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventMenuItems,
  events,
  meals,
  restaurantQuotes,
  restaurants,
} from '../../db/schema/index.js';
import type {
  GeneratedVendorBid,
  SeededRestaurantInfo,
} from '../../integrations/vendor-sim/index.js';

export interface StoredQuoteRecord {
  id: string;
  eventId: string;
  restaurantId: string;
  restaurantName: string;
  status: QuoteStatus;
  tierPrices: TierPrice[];
  validUntil: Date;
  score: string | null;
  details: VendorBidDetails | null;
  isSimulated: boolean;
  createdAt: Date;
}

export interface RestaurantScoringMetadata {
  id: string;
  rating: number | null;
  capacity: number;
  vegMealCount: number;
  nonVegMealCount: number;
}

export interface ApproveQuoteTransactionInput {
  eventId: string;
  quoteId: string;
  restaurantId: string;
  approvedMealIds: readonly string[];
  actorId: string;
  fromStatus: EventStatus;
}

export interface QuotesRepository {
  listRestaurants(limit?: number): Promise<SeededRestaurantInfo[]>;
  listRestaurantMetadata(
    restaurantIds: readonly string[],
  ): Promise<Map<string, RestaurantScoringMetadata>>;
  replaceEventQuotes(
    eventId: string,
    bids: readonly GeneratedVendorBid[],
  ): Promise<StoredQuoteRecord[]>;
  listByEventId(eventId: string): Promise<StoredQuoteRecord[]>;
  findQuoteById(
    eventId: string,
    quoteId: string,
  ): Promise<StoredQuoteRecord | null>;
  findRestaurantMealIds(
    restaurantId: string,
    mealIds: readonly string[],
  ): Promise<string[]>;
  approveQuoteTransaction(
    input: ApproveQuoteTransactionInput,
  ): Promise<StoredQuoteRecord>;
  listApprovedMenu(eventId: string): Promise<MenuMealItem[]>;
  listMealsByRestaurant(restaurantId: string): Promise<MenuMealItem[]>;
}

export function createDrizzleQuotesRepository(
  database: typeof defaultDb,
): QuotesRepository {
  return {
    async listRestaurants(limit: number = 5): Promise<SeededRestaurantInfo[]> {
      return database
        .select({
          id: restaurants.id,
          name: restaurants.name,
          rating: restaurants.rating,
          capacity: restaurants.capacity,
        })
        .from(restaurants)
        .orderBy(asc(restaurants.name))
        .limit(limit);
    },

    async listRestaurantMetadata(
      restaurantIds: readonly string[],
    ): Promise<Map<string, RestaurantScoringMetadata>> {
      const map = new Map<string, RestaurantScoringMetadata>();
      if (restaurantIds.length === 0) return map;

      const restRows = await database
        .select({
          id: restaurants.id,
          rating: restaurants.rating,
          capacity: restaurants.capacity,
        })
        .from(restaurants)
        .where(inArray(restaurants.id, [...restaurantIds]));

      const mealCounts = await database
        .select({
          restaurantId: meals.restaurantId,
          vegCount: sql<number>`count(*) filter (where ${meals.isVeg} = true)::int`,
          nonVegCount: sql<number>`count(*) filter (where ${meals.isVeg} = false)::int`,
        })
        .from(meals)
        .where(inArray(meals.restaurantId, [...restaurantIds]))
        .groupBy(meals.restaurantId);

      const countByRestaurant = new Map(
        mealCounts.map((row) => [row.restaurantId, row]),
      );

      for (const rest of restRows) {
        const counts = countByRestaurant.get(rest.id);
        map.set(rest.id, {
          id: rest.id,
          rating: rest.rating !== null ? Number.parseFloat(rest.rating) : null,
          capacity: rest.capacity,
          vegMealCount: counts?.vegCount ?? 0,
          nonVegMealCount: counts?.nonVegCount ?? 0,
        });
      }

      return map;
    },

    async replaceEventQuotes(
      eventId: string,
      bids: readonly GeneratedVendorBid[],
    ): Promise<StoredQuoteRecord[]> {
      return database.transaction(async (tx) => {
        await tx
          .delete(restaurantQuotes)
          .where(eq(restaurantQuotes.eventId, eventId));

        if (bids.length === 0) return [];

        const inserted = await tx
          .insert(restaurantQuotes)
          .values(
            bids.map((bid) => ({
              eventId,
              restaurantId: bid.restaurantId,
              status: bid.status,
              tierPrices: bid.tierPrices,
              validUntil: bid.validUntil,
              score: bid.score,
              details: bid.details,
              isSimulated: true,
            })),
          )
          .returning();

        const nameById = new Map(
          bids.map((bid) => [bid.restaurantId, bid.restaurantName]),
        );

        return inserted.map((row) => ({
          id: row.id,
          eventId: row.eventId,
          restaurantId: row.restaurantId,
          restaurantName: nameById.get(row.restaurantId) ?? 'Restaurant',
          status: row.status,
          tierPrices: row.tierPrices,
          validUntil: row.validUntil,
          score: row.score,
          details: row.details,
          isSimulated: row.isSimulated,
          createdAt: row.createdAt,
        }));
      });
    },

    async listByEventId(eventId: string): Promise<StoredQuoteRecord[]> {
      const rows = await database
        .select({
          quote: restaurantQuotes,
          restaurantName: restaurants.name,
        })
        .from(restaurantQuotes)
        .innerJoin(
          restaurants,
          eq(restaurants.id, restaurantQuotes.restaurantId),
        )
        .where(eq(restaurantQuotes.eventId, eventId))
        .orderBy(desc(restaurantQuotes.score));

      return rows.map((row) => ({
        id: row.quote.id,
        eventId: row.quote.eventId,
        restaurantId: row.quote.restaurantId,
        restaurantName: row.restaurantName,
        status: row.quote.status,
        tierPrices: row.quote.tierPrices,
        validUntil: row.quote.validUntil,
        score: row.quote.score,
        details: row.quote.details,
        isSimulated: row.quote.isSimulated,
        createdAt: row.quote.createdAt,
      }));
    },

    async findQuoteById(
      eventId: string,
      quoteId: string,
    ): Promise<StoredQuoteRecord | null> {
      const [row] = await database
        .select({
          quote: restaurantQuotes,
          restaurantName: restaurants.name,
        })
        .from(restaurantQuotes)
        .innerJoin(
          restaurants,
          eq(restaurants.id, restaurantQuotes.restaurantId),
        )
        .where(
          and(
            eq(restaurantQuotes.eventId, eventId),
            eq(restaurantQuotes.id, quoteId),
          ),
        )
        .limit(1);

      if (!row) return null;
      return {
        id: row.quote.id,
        eventId: row.quote.eventId,
        restaurantId: row.quote.restaurantId,
        restaurantName: row.restaurantName,
        status: row.quote.status,
        tierPrices: row.quote.tierPrices,
        validUntil: row.quote.validUntil,
        score: row.quote.score,
        details: row.quote.details,
        isSimulated: row.quote.isSimulated,
        createdAt: row.quote.createdAt,
      };
    },

    async findRestaurantMealIds(
      restaurantId: string,
      mealIds: readonly string[],
    ): Promise<string[]> {
      if (mealIds.length === 0) return [];
      const rows = await database
        .select({ id: meals.id })
        .from(meals)
        .where(
          and(
            eq(meals.restaurantId, restaurantId),
            inArray(meals.id, [...mealIds]),
          ),
        );
      return rows.map((r) => r.id);
    },

    async approveQuoteTransaction(
      input: ApproveQuoteTransactionInput,
    ): Promise<StoredQuoteRecord> {
      return database.transaction(async (tx) => {
        await tx
          .update(restaurantQuotes)
          .set({ status: 'REJECTED' })
          .where(
            and(
              eq(restaurantQuotes.eventId, input.eventId),
              ne(restaurantQuotes.id, input.quoteId),
            ),
          );

        const [accepted] = await tx
          .update(restaurantQuotes)
          .set({ status: 'ACCEPTED' })
          .where(
            and(
              eq(restaurantQuotes.eventId, input.eventId),
              eq(restaurantQuotes.id, input.quoteId),
            ),
          )
          .returning();

        if (!accepted) {
          throw new Error('Failed to mark quote as accepted');
        }

        await tx
          .delete(eventMenuItems)
          .where(eq(eventMenuItems.eventId, input.eventId));

        await tx.insert(eventMenuItems).values(
          input.approvedMealIds.map((mealId) => ({
            eventId: input.eventId,
            mealId,
            approved: true,
          })),
        );

        await tx
          .update(events)
          .set({ status: 'LOCKING' })
          .where(eq(events.id, input.eventId));

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: input.eventId,
          action: 'QUOTE_APPROVED',
          actorId: input.actorId,
          metadata: {
            quoteId: input.quoteId,
            restaurantId: input.restaurantId,
            approvedMealIds: [...input.approvedMealIds],
            from: input.fromStatus,
            to: 'LOCKING',
          },
        });

        const [rest] = await tx
          .select({ name: restaurants.name })
          .from(restaurants)
          .where(eq(restaurants.id, accepted.restaurantId))
          .limit(1);

        return {
          id: accepted.id,
          eventId: accepted.eventId,
          restaurantId: accepted.restaurantId,
          restaurantName: rest?.name ?? 'Restaurant',
          status: accepted.status,
          tierPrices: accepted.tierPrices,
          validUntil: accepted.validUntil,
          score: accepted.score,
          details: accepted.details,
          isSimulated: accepted.isSimulated,
          createdAt: accepted.createdAt,
        };
      });
    },

    async listApprovedMenu(eventId: string): Promise<MenuMealItem[]> {
      const rows = await database
        .select({
          mealId: meals.id,
          restaurantId: meals.restaurantId,
          name: meals.name,
          description: meals.description,
          price: meals.price,
          isVeg: meals.isVeg,
          portion: meals.portion,
          approved: eventMenuItems.approved,
        })
        .from(eventMenuItems)
        .innerJoin(meals, eq(meals.id, eventMenuItems.mealId))
        .where(
          and(
            eq(eventMenuItems.eventId, eventId),
            eq(eventMenuItems.approved, true),
          ),
        )
        .orderBy(asc(meals.price), asc(meals.name));

      return rows;
    },

    async listMealsByRestaurant(restaurantId: string): Promise<MenuMealItem[]> {
      const rows = await database
        .select({
          mealId: meals.id,
          restaurantId: meals.restaurantId,
          name: meals.name,
          description: meals.description,
          price: meals.price,
          isVeg: meals.isVeg,
          portion: meals.portion,
        })
        .from(meals)
        .where(eq(meals.restaurantId, restaurantId))
        .orderBy(asc(meals.price), asc(meals.name));

      return rows.map((row) => ({ ...row, approved: false }));
    },
  };
}
