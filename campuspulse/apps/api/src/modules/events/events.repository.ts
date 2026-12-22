import type {
  EventStatus,
  MealSlot,
  VegNonVegSplit,
} from '@campuspulse/shared';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventCaptains,
  eventConfigs,
  events,
  mealSlots,
  participants,
  users,
} from '../../db/schema/index.js';

export interface EventRecord {
  id: string;
  organiserId: string;
  name: string;
  venue: string;
  eventDate: Date;
  status: EventStatus;
  shareToken: string | null;
  lockedCount: number;
  targetParticipants: number;
  minThreshold: number;
  createdAt: Date;
}

export interface EventConfigRecord {
  eventId: string;
  budgetPerPerson: number;
  expectedParticipants: number | null;
  targetParticipants: number;
  minThreshold: number;
  selectionDeadline: Date;
  autoOrderEnabled: boolean;
  vegNonvegSplit: VegNonVegSplit | null;
  deliveryTime: string;
  sponsorContribution: number;
}

export interface MealSlotRecord {
  id: string;
  eventId: string;
  slot: MealSlot;
  deliveryTime: string;
}

export interface EventWithDetails {
  event: EventRecord;
  config: EventConfigRecord;
  mealSlots: MealSlotRecord[];
}

export interface CreateEventRecordInput {
  organiserId: string;
  name: string;
  venue: string;
  eventDate: Date;
  config: {
    budgetPerPerson: number;
    expectedParticipants: number | null;
    targetParticipants: number;
    minThreshold: number;
    selectionDeadline: Date;
    autoOrderEnabled: boolean;
    vegNonvegSplit: VegNonVegSplit | null;
    deliveryTime: string;
    sponsorContribution: number;
  };
  mealSlot: {
    slot: MealSlot;
    deliveryTime: string;
  };
}

export interface EventsRepository {
  create(input: CreateEventRecordInput): Promise<EventWithDetails>;
  findByIdWithDetails(id: string): Promise<EventWithDetails | null>;
  findByShareTokenWithDetails(
    shareToken: string,
  ): Promise<EventWithDetails | null>;
  listByOrganiser(organiserId: string): Promise<EventRecord[]>;
  listByStatus(status: EventStatus): Promise<EventRecord[]>;
  listNonDraft(): Promise<EventRecord[]>;
  listAll(): Promise<EventRecord[]>;
  publish(input: {
    eventId: string;
    actorId: string;
    shareToken: string;
  }): Promise<EventRecord>;
  transitionStatus(input: {
    eventId: string;
    from: EventStatus;
    to: EventStatus;
    actorId: string;
    action: string;
  }): Promise<EventRecord>;
}

async function fetchLockedCounts(
  database: typeof defaultDb,
  eventIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (eventIds.length === 0) return counts;

  const rows = await database
    .select({
      eventId: participants.eventId,
      lockedCount: sql<number>`count(*)::int`,
    })
    .from(participants)
    .where(
      and(
        inArray(participants.eventId, eventIds),
        inArray(participants.status, ['LOCKED', 'COLLECTED']),
      ),
    )
    .groupBy(participants.eventId);

  for (const row of rows) {
    counts.set(row.eventId, row.lockedCount);
  }
  return counts;
}

function mapEventWithConfig(
  row: {
    event: typeof events.$inferSelect;
    config: typeof eventConfigs.$inferSelect;
  },
  lockedCounts: Map<string, number>,
): EventRecord {
  return {
    id: row.event.id,
    organiserId: row.event.organiserId,
    name: row.event.name,
    venue: row.event.venue,
    eventDate: row.event.eventDate,
    status: row.event.status,
    shareToken: row.event.shareToken,
    lockedCount: lockedCounts.get(row.event.id) ?? 0,
    targetParticipants: row.config.targetParticipants,
    minThreshold: row.config.minThreshold,
    createdAt: row.event.createdAt,
  };
}

export function createDrizzleEventsRepository(
  database: typeof defaultDb,
): EventsRepository {
  async function loadDetails(
    eventRow: typeof events.$inferSelect,
  ): Promise<EventWithDetails | null> {
    const [config] = await database
      .select()
      .from(eventConfigs)
      .where(eq(eventConfigs.eventId, eventRow.id))
      .limit(1);

    if (!config) return null;

    const slots = await database
      .select()
      .from(mealSlots)
      .where(eq(mealSlots.eventId, eventRow.id));

    const lockedCounts = await fetchLockedCounts(database, [eventRow.id]);

    return {
      event: mapEventWithConfig({ event: eventRow, config }, lockedCounts),
      config,
      mealSlots: slots,
    };
  }

  return {
    async create(input: CreateEventRecordInput): Promise<EventWithDetails> {
      return database.transaction(async (tx) => {
        const [event] = await tx
          .insert(events)
          .values({
            organiserId: input.organiserId,
            name: input.name,
            venue: input.venue,
            eventDate: input.eventDate,
            status: 'DRAFT',
          })
          .returning();

        if (!event) {
          throw new Error('Failed to create event');
        }

        const [config] = await tx
          .insert(eventConfigs)
          .values({
            eventId: event.id,
            budgetPerPerson: input.config.budgetPerPerson,
            expectedParticipants: input.config.expectedParticipants,
            targetParticipants: input.config.targetParticipants,
            minThreshold: input.config.minThreshold,
            selectionDeadline: input.config.selectionDeadline,
            autoOrderEnabled: input.config.autoOrderEnabled,
            vegNonvegSplit: input.config.vegNonvegSplit,
            deliveryTime: input.config.deliveryTime,
            sponsorContribution: input.config.sponsorContribution,
          })
          .returning();

        if (!config) {
          throw new Error('Failed to create event configuration');
        }

        const [slot] = await tx
          .insert(mealSlots)
          .values({
            eventId: event.id,
            slot: input.mealSlot.slot,
            deliveryTime: input.mealSlot.deliveryTime,
          })
          .returning();

        if (!slot) {
          throw new Error('Failed to create event meal slot');
        }

        // Single-campus MVP: automatically assign existing captains so they
        // can receive the batch and scan QR passes for newly created events.
        const captains = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, 'CAPTAIN'));

        if (captains.length > 0) {
          await tx
            .insert(eventCaptains)
            .values(
              captains.map((captain) => ({
                eventId: event.id,
                captainId: captain.id,
              })),
            )
            .onConflictDoNothing();
        }

        return {
          event: {
            id: event.id,
            organiserId: event.organiserId,
            name: event.name,
            venue: event.venue,
            eventDate: event.eventDate,
            status: event.status,
            shareToken: event.shareToken,
            lockedCount: 0,
            targetParticipants: config.targetParticipants,
            minThreshold: config.minThreshold,
            createdAt: event.createdAt,
          },
          config,
          mealSlots: [slot],
        };
      });
    },

    async findByIdWithDetails(id: string): Promise<EventWithDetails | null> {
      const [event] = await database
        .select()
        .from(events)
        .where(eq(events.id, id))
        .limit(1);

      return event ? loadDetails(event) : null;
    },

    async findByShareTokenWithDetails(
      shareToken: string,
    ): Promise<EventWithDetails | null> {
      const [event] = await database
        .select()
        .from(events)
        .where(eq(events.shareToken, shareToken))
        .limit(1);

      return event ? loadDetails(event) : null;
    },

    async listByOrganiser(organiserId: string): Promise<EventRecord[]> {
      const rows = await database
        .select({ event: events, config: eventConfigs })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .where(eq(events.organiserId, organiserId))
        .orderBy(desc(events.createdAt));

      const lockedCounts = await fetchLockedCounts(
        database,
        rows.map((r) => r.event.id),
      );
      return rows.map((row) => mapEventWithConfig(row, lockedCounts));
    },

    async listByStatus(status: EventStatus): Promise<EventRecord[]> {
      const rows = await database
        .select({ event: events, config: eventConfigs })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .where(eq(events.status, status))
        .orderBy(desc(events.createdAt));

      const lockedCounts = await fetchLockedCounts(
        database,
        rows.map((r) => r.event.id),
      );
      return rows.map((row) => mapEventWithConfig(row, lockedCounts));
    },

    async listNonDraft(): Promise<EventRecord[]> {
      const rows = await database
        .select({ event: events, config: eventConfigs })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .where(ne(events.status, 'DRAFT'))
        .orderBy(desc(events.createdAt));

      const lockedCounts = await fetchLockedCounts(
        database,
        rows.map((r) => r.event.id),
      );
      return rows.map((row) => mapEventWithConfig(row, lockedCounts));
    },

    async listAll(): Promise<EventRecord[]> {
      const rows = await database
        .select({ event: events, config: eventConfigs })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .orderBy(desc(events.createdAt));

      const lockedCounts = await fetchLockedCounts(
        database,
        rows.map((r) => r.event.id),
      );
      return rows.map((row) => mapEventWithConfig(row, lockedCounts));
    },

    async publish(input: {
      eventId: string;
      actorId: string;
      shareToken: string;
    }): Promise<EventRecord> {
      return database.transaction(async (tx) => {
        const [updated] = await tx
          .update(events)
          .set({
            status: 'OPEN',
            shareToken: input.shareToken,
          })
          .where(eq(events.id, input.eventId))
          .returning();

        if (!updated) {
          throw new Error('Failed to publish event');
        }

        const [config] = await tx
          .select()
          .from(eventConfigs)
          .where(eq(eventConfigs.eventId, updated.id))
          .limit(1);

        if (!config) {
          throw new Error('Event configuration not found');
        }

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: updated.id,
          action: 'EVENT_PUBLISHED',
          actorId: input.actorId,
          metadata: { from: 'DRAFT', to: 'OPEN', shareToken: input.shareToken },
        });

        const [countRow] = await tx
          .select({ lockedCount: sql<number>`count(*)::int` })
          .from(participants)
          .where(
            and(
              eq(participants.eventId, updated.id),
              inArray(participants.status, ['LOCKED', 'COLLECTED']),
            ),
          );

        return {
          id: updated.id,
          organiserId: updated.organiserId,
          name: updated.name,
          venue: updated.venue,
          eventDate: updated.eventDate,
          status: updated.status,
          shareToken: updated.shareToken,
          lockedCount: countRow?.lockedCount ?? 0,
          targetParticipants: config.targetParticipants,
          minThreshold: config.minThreshold,
          createdAt: updated.createdAt,
        };
      });
    },

    async transitionStatus(input: {
      eventId: string;
      from: EventStatus;
      to: EventStatus;
      actorId: string;
      action: string;
    }): Promise<EventRecord> {
      return database.transaction(async (tx) => {
        const [updated] = await tx
          .update(events)
          .set({ status: input.to })
          .where(eq(events.id, input.eventId))
          .returning();

        if (!updated) {
          throw new Error('Failed to update event status');
        }

        const [config] = await tx
          .select()
          .from(eventConfigs)
          .where(eq(eventConfigs.eventId, updated.id))
          .limit(1);

        if (!config) {
          throw new Error('Event configuration not found');
        }

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: updated.id,
          action: input.action,
          actorId: input.actorId,
          metadata: { from: input.from, to: input.to },
        });

        const [countRow] = await tx
          .select({ lockedCount: sql<number>`count(*)::int` })
          .from(participants)
          .where(
            and(
              eq(participants.eventId, updated.id),
              inArray(participants.status, ['LOCKED', 'COLLECTED']),
            ),
          );

        return {
          id: updated.id,
          organiserId: updated.organiserId,
          name: updated.name,
          venue: updated.venue,
          eventDate: updated.eventDate,
          status: updated.status,
          shareToken: updated.shareToken,
          lockedCount: countRow?.lockedCount ?? 0,
          targetParticipants: config.targetParticipants,
          minThreshold: config.minThreshold,
          createdAt: updated.createdAt,
        };
      });
    },
  };
}
