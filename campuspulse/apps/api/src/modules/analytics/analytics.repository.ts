import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventBatches,
  eventConfigs,
  events,
  participants,
  payments,
  pickupPasses,
  pickupRecords,
  rescueItems,
} from '../../db/schema/index.js';
import type { EventAnalyticsSnapshot } from './compute.js';

export interface AnalyticsRepository {
  getEventAnalyticsSnapshot(
    eventId: string,
  ): Promise<EventAnalyticsSnapshot | null>;
}

export function createDrizzleAnalyticsRepository(
  database: typeof defaultDb,
): AnalyticsRepository {
  return {
    async getEventAnalyticsSnapshot(
      eventId: string,
    ): Promise<EventAnalyticsSnapshot | null> {
      const [eventRow] = await database
        .select({
          eventId: events.id,
          organiserId: events.organiserId,
          eventName: events.name,
          eventStatus: events.status,
          eventDate: events.eventDate,
          deliveryTime: eventConfigs.deliveryTime,
          budgetPerPerson: eventConfigs.budgetPerPerson,
          sponsorContribution: eventConfigs.sponsorContribution,
          targetParticipants: eventConfigs.targetParticipants,
          minThreshold: eventConfigs.minThreshold,
          batchLockedCount: eventBatches.lockedCount,
          batchFinalTierPrice: eventBatches.finalTierPrice,
          batchPlacedAt: eventBatches.placedAt,
        })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .leftJoin(eventBatches, eq(eventBatches.eventId, events.id))
        .where(eq(events.id, eventId))
        .limit(1);

      if (!eventRow) return null;

      const [
        participantCounts,
        paidRow,
        paymentsSumRow,
        receivedLog,
        completedScansRow,
        duplicateScansRow,
        rescueRows,
      ] = await Promise.all([
        database
          .select({
            registered: sql<number>`count(*)::int`,
            selected: sql<number>`count(*) filter (where ${participants.mealId} is not null or ${participants.status} in ('SELECTED', 'LOCKED', 'COLLECTED'))::int`,
            locked: sql<number>`count(*) filter (where ${participants.status} in ('LOCKED', 'COLLECTED'))::int`,
            collected: sql<number>`count(*) filter (where ${participants.status} = 'COLLECTED')::int`,
          })
          .from(participants)
          .where(eq(participants.eventId, eventId)),

        database
          .select({
            paidParticipants: sql<number>`count(distinct ${payments.participantId})::int`,
          })
          .from(payments)
          .innerJoin(participants, eq(participants.id, payments.participantId))
          .where(
            and(
              eq(participants.eventId, eventId),
              inArray(payments.status, ['SUCCESS', 'REFUNDED']),
            ),
          ),

        database
          .select({
            total: sql<number>`coalesce(sum(${payments.amount}), 0)::int`,
          })
          .from(payments)
          .innerJoin(participants, eq(participants.id, payments.participantId))
          .where(
            and(
              eq(participants.eventId, eventId),
              eq(payments.status, 'SUCCESS'),
            ),
          ),

        database
          .select({
            createdAt: auditLogs.createdAt,
            metadata: auditLogs.metadata,
          })
          .from(auditLogs)
          .where(
            and(
              eq(auditLogs.entity, 'event'),
              eq(auditLogs.entityId, eventId),
              eq(auditLogs.action, 'BATCH_RECEIVED'),
            ),
          )
          .orderBy(desc(auditLogs.createdAt))
          .limit(1),

        database
          .select({
            count: sql<number>`count(*)::int`,
          })
          .from(pickupRecords)
          .innerJoin(pickupPasses, eq(pickupPasses.id, pickupRecords.passId))
          .where(eq(pickupPasses.eventId, eventId)),

        database
          .select({
            count: sql<number>`count(*)::int`,
          })
          .from(auditLogs)
          .where(
            and(
              eq(auditLogs.entity, 'pickup_pass'),
              eq(auditLogs.action, 'PICKUP_DUPLICATE_ATTEMPT'),
              sql`${auditLogs.metadata}->>'eventId' = ${eventId}`,
            ),
          ),

        database
          .select({
            eligibilityStatus: rescueItems.eligibilityStatus,
            units: sql<number>`coalesce(sum(${rescueItems.quantity}), 0)::int`,
          })
          .from(rescueItems)
          .where(eq(rescueItems.eventId, eventId))
          .groupBy(rescueItems.eligibilityStatus),
      ]);

      const counts = participantCounts[0] ?? {
        registered: 0,
        selected: 0,
        locked: 0,
        collected: 0,
      };
      const paid = paidRow[0]?.paidParticipants ?? 0;
      const collectedPaymentsTotal = paymentsSumRow[0]?.total ?? 0;

      let receivedAt: Date | null = null;
      const log = receivedLog[0];
      if (log) {
        const metaReceivedAt = log.metadata?.['receivedAt'];
        if (typeof metaReceivedAt === 'string') {
          const parsed = new Date(metaReceivedAt);
          receivedAt = Number.isNaN(parsed.getTime()) ? log.createdAt : parsed;
        } else {
          receivedAt = log.createdAt;
        }
      }

      const surplus = {
        eligibleUnits: 0,
        claimedUnits: 0,
        ineligibleUnits: 0,
        pendingUnits: 0,
        disposedUnits: 0,
      };
      for (const row of rescueRows) {
        switch (row.eligibilityStatus) {
          case 'ELIGIBLE':
            surplus.eligibleUnits += row.units;
            break;
          case 'CLAIMED':
            surplus.claimedUnits += row.units;
            break;
          case 'INELIGIBLE':
            surplus.ineligibleUnits += row.units;
            break;
          case 'PENDING':
            surplus.pendingUnits += row.units;
            break;
          case 'DISPOSED':
            surplus.disposedUnits += row.units;
            break;
        }
      }

      return {
        eventId: eventRow.eventId,
        organiserId: eventRow.organiserId,
        eventName: eventRow.eventName,
        eventStatus: eventRow.eventStatus,
        eventDate: eventRow.eventDate,
        deliveryTime: eventRow.deliveryTime,
        budgetPerPerson: eventRow.budgetPerPerson,
        sponsorContribution: eventRow.sponsorContribution,
        targetParticipants: eventRow.targetParticipants,
        minThreshold: eventRow.minThreshold,
        batch:
          eventRow.batchLockedCount !== null &&
          eventRow.batchFinalTierPrice !== null
            ? {
                lockedCount: eventRow.batchLockedCount,
                finalTierPrice: eventRow.batchFinalTierPrice,
                placedAt: eventRow.batchPlacedAt,
              }
            : null,
        receivedAt,
        funnelCounts: {
          registered: counts.registered,
          selected: counts.selected,
          paid,
          locked: counts.locked,
          collected: counts.collected,
        },
        collectedPaymentsTotal,
        qr: {
          completedScans: completedScansRow[0]?.count ?? 0,
          duplicateAttempts: duplicateScansRow[0]?.count ?? 0,
        },
        surplus,
      };
    },
  };
}
