import type {
  BatchStatus,
  CaptainAssignedEvent,
  CaptainEventDetailResponse,
  CaptainReconciliationResponse,
  CloseShiftResponse,
  EventStatus,
  ManifestMealItem,
  MarkBatchReceivedRequest,
  MarkBatchReceivedResponse,
  ReconciliationIncident,
  SealedPackItem,
} from '@campuspulse/shared';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventBatches,
  eventCaptains,
  eventConfigs,
  events,
  meals,
  participants,
  pickupPasses,
  pickupRecords,
} from '../../db/schema/index.js';
import { AppError } from '../../utils/errors.js';
import { transition } from '../events/state-machine.js';
import { transitionBatch } from './batch-state-machine.js';

export interface CaptainReceiveSnapshot {
  eventId: string;
  eventStatus: EventStatus;
  isAssigned: boolean;
  batch: {
    id: string;
    status: BatchStatus;
  } | null;
  packIds: string[];
}

export interface CaptainRepository {
  listAssignedEvents(input: {
    captainId: string;
    isAdmin: boolean;
  }): Promise<CaptainAssignedEvent[]>;
  getEventDetail(input: {
    eventId: string;
    captainId: string;
    isAdmin: boolean;
  }): Promise<CaptainEventDetailResponse | null>;
  markBatchReceivedTransaction(input: {
    eventId: string;
    captainId: string;
    isAdmin: boolean;
    body: MarkBatchReceivedRequest;
    now: Date;
  }): Promise<MarkBatchReceivedResponse>;
  getReconciliation(input: {
    eventId: string;
    captainId: string;
    isAdmin: boolean;
  }): Promise<CaptainReconciliationResponse | null>;
  closeShiftTransaction(input: {
    eventId: string;
    captainId: string;
    isAdmin: boolean;
    now: Date;
  }): Promise<CloseShiftResponse>;
  getManifestAndPickupsExport(input: {
    eventId: string;
    captainId: string;
    isAdmin: boolean;
  }): Promise<{
    eventName: string;
    manifest: ManifestMealItem[];
    pickups: Array<{
      mealName: string;
      isVeg: boolean;
      participantStatus: string;
      captainId: string | null;
      collectedAt: string | null;
    }>;
  } | null>;
}

function buildSealedPacks(items: ManifestMealItem[]): SealedPackItem[] {
  return items.map((item) => ({
    id: `pack-${item.mealId}`,
    mealId: item.mealId,
    mealName: item.mealName,
    isVeg: item.isVeg,
    quantity: item.orderedCount,
  }));
}

async function computeManifestItems(
  dbOrTx: typeof defaultDb,
  eventId: string,
): Promise<ManifestMealItem[]> {
  const rows = await dbOrTx
    .select({
      mealId: participants.mealId,
      status: participants.status,
      mealName: meals.name,
      isVeg: meals.isVeg,
    })
    .from(participants)
    .innerJoin(meals, eq(meals.id, participants.mealId))
    .where(
      and(
        eq(participants.eventId, eventId),
        inArray(participants.status, ['LOCKED', 'COLLECTED']),
      ),
    );

  const grouped = new Map<string, ManifestMealItem>();
  for (const row of rows) {
    if (!row.mealId) continue;
    const existing = grouped.get(row.mealId) ?? {
      mealId: row.mealId,
      mealName: row.mealName,
      isVeg: row.isVeg,
      orderedCount: 0,
      collectedCount: 0,
    };
    existing.orderedCount += 1;
    if (row.status === 'COLLECTED') {
      existing.collectedCount += 1;
    }
    grouped.set(row.mealId, existing);
  }

  return [...grouped.values()].sort((a, b) =>
    a.mealName.localeCompare(b.mealName),
  );
}

export function createDrizzleCaptainRepository(
  database: typeof defaultDb,
): CaptainRepository {
  return {
    async listAssignedEvents(input): Promise<CaptainAssignedEvent[]> {
      const assignedIds = input.isAdmin
        ? null
        : (
            await database
              .select({ eventId: eventCaptains.eventId })
              .from(eventCaptains)
              .where(eq(eventCaptains.captainId, input.captainId))
          ).map((r) => r.eventId);

      if (assignedIds !== null && assignedIds.length === 0) {
        return [];
      }

      const eventRows = await database
        .select({
          eventId: events.id,
          name: events.name,
          venue: events.venue,
          eventDate: events.eventDate,
          deliveryTime: eventConfigs.deliveryTime,
          eventStatus: events.status,
          batchId: eventBatches.id,
          batchKey: eventBatches.batchKey,
          batchStatus: eventBatches.status,
          batchLockedCount: eventBatches.lockedCount,
          finalTierPrice: eventBatches.finalTierPrice,
        })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .leftJoin(eventBatches, eq(eventBatches.eventId, events.id))
        .where(
          assignedIds !== null ? inArray(events.id, assignedIds) : undefined,
        )
        .orderBy(desc(events.createdAt));

      const results: CaptainAssignedEvent[] = [];
      for (const row of eventRows) {
        const items = await computeManifestItems(database, row.eventId);
        const totalLocked = items.reduce((s, i) => s + i.orderedCount, 0);
        const totalCollected = items.reduce((s, i) => s + i.collectedCount, 0);
        results.push({
          eventId: row.eventId,
          name: row.name,
          venue: row.venue,
          eventDate: row.eventDate.toISOString(),
          deliveryTime: row.deliveryTime,
          eventStatus: row.eventStatus,
          batchId: row.batchId,
          batchKey: row.batchKey,
          batchStatus: row.batchStatus,
          lockedCount: row.batchLockedCount ?? totalLocked,
          finalTierPrice: row.finalTierPrice,
          totalCollected,
        });
      }

      return results;
    },

    async getEventDetail(input): Promise<CaptainEventDetailResponse | null> {
      const [eventRow] = await database
        .select({
          eventId: events.id,
          name: events.name,
          venue: events.venue,
          eventDate: events.eventDate,
          deliveryTime: eventConfigs.deliveryTime,
          eventStatus: events.status,
          batchId: eventBatches.id,
          batchKey: eventBatches.batchKey,
          batchStatus: eventBatches.status,
          batchLockedCount: eventBatches.lockedCount,
          finalTierPrice: eventBatches.finalTierPrice,
        })
        .from(events)
        .innerJoin(eventConfigs, eq(eventConfigs.eventId, events.id))
        .leftJoin(eventBatches, eq(eventBatches.eventId, events.id))
        .where(eq(events.id, input.eventId))
        .limit(1);

      if (!eventRow) return null;

      if (!input.isAdmin) {
        const [assignment] = await database
          .select({ id: eventCaptains.id })
          .from(eventCaptains)
          .where(
            and(
              eq(eventCaptains.eventId, input.eventId),
              eq(eventCaptains.captainId, input.captainId),
            ),
          )
          .limit(1);
        if (!assignment) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'You are not assigned as captain for this event',
          );
        }
      }

      const items = await computeManifestItems(database, input.eventId);
      const totalLocked = items.reduce((s, i) => s + i.orderedCount, 0);
      const totalCollected = items.reduce((s, i) => s + i.collectedCount, 0);

      const [receivedLog] = await database
        .select({
          actorId: auditLogs.actorId,
          metadata: auditLogs.metadata,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.entity, 'event'),
            eq(auditLogs.entityId, input.eventId),
            eq(auditLogs.action, 'BATCH_RECEIVED'),
          ),
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(1);

      const meta = receivedLog?.metadata ?? null;
      const shortfallCount =
        typeof meta?.['shortfallCount'] === 'number'
          ? meta['shortfallCount']
          : 0;
      const shortfallNotes =
        typeof meta?.['shortfallNotes'] === 'string'
          ? meta['shortfallNotes']
          : null;

      return {
        event: {
          eventId: eventRow.eventId,
          name: eventRow.name,
          venue: eventRow.venue,
          eventDate: eventRow.eventDate.toISOString(),
          deliveryTime: eventRow.deliveryTime,
          eventStatus: eventRow.eventStatus,
          batchId: eventRow.batchId,
          batchKey: eventRow.batchKey,
          batchStatus: eventRow.batchStatus,
          lockedCount: eventRow.batchLockedCount ?? totalLocked,
          finalTierPrice: eventRow.finalTierPrice,
          totalCollected,
        },
        manifest: {
          eventId: eventRow.eventId,
          batchStatus: eventRow.batchStatus,
          totalLocked,
          totalCollected,
          totalRemaining: Math.max(0, totalLocked - totalCollected),
          items,
        },
        sealedPacks: buildSealedPacks(items),
        receivedByCaptainId: receivedLog?.actorId ?? null,
        receivedAt: receivedLog?.createdAt.toISOString() ?? null,
        shortfallCount,
        shortfallNotes,
      };
    },

    async markBatchReceivedTransaction(
      input,
    ): Promise<MarkBatchReceivedResponse> {
      return database.transaction(async (tx) => {
        const [lockedEvent] = await tx
          .select({ id: events.id, status: events.status })
          .from(events)
          .where(eq(events.id, input.eventId))
          .for('update')
          .limit(1);

        if (!lockedEvent) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }

        if (!input.isAdmin) {
          const [assignment] = await tx
            .select({ id: eventCaptains.id })
            .from(eventCaptains)
            .where(
              and(
                eq(eventCaptains.eventId, input.eventId),
                eq(eventCaptains.captainId, input.captainId),
              ),
            )
            .limit(1);
          if (!assignment) {
            throw new AppError(
              403,
              'FORBIDDEN',
              'You are not assigned as captain for this event',
            );
          }
        }

        const [lockedBatch] = await tx
          .select({
            id: eventBatches.id,
            status: eventBatches.status,
          })
          .from(eventBatches)
          .where(eq(eventBatches.eventId, input.eventId))
          .for('update')
          .limit(1);

        if (!lockedBatch) {
          throw new AppError(
            409,
            'BATCH_NOT_FOUND',
            'No batch order exists for this event yet',
          );
        }

        // Enforce ACID state machine transitions on BOTH event and batch
        const nextEventStatus = transition(lockedEvent.status, 'RECEIVED');
        const nextBatchStatus = transitionBatch(lockedBatch.status, 'RECEIVED');

        const manifestItems = await computeManifestItems(
          tx as unknown as typeof defaultDb,
          input.eventId,
        );
        const requiredPackIds = buildSealedPacks(manifestItems).map(
          (p) => p.id,
        );
        const confirmedSet = new Set(input.body.confirmedPackIds);
        const allChecked = requiredPackIds.every((id) => confirmedSet.has(id));
        const hasShortfall =
          input.body.shortfallCount > 0 &&
          Boolean(input.body.shortfallNotes?.trim());

        if (!(input.body.allPacksConfirmed && allChecked) && !hasShortfall) {
          throw new AppError(
            400,
            'PACK_CONFIRMATION_REQUIRED',
            'Confirm every sealed pack checkbox or record a shortfall count and notes before marking received.',
          );
        }

        await tx
          .update(eventBatches)
          .set({ status: nextBatchStatus })
          .where(eq(eventBatches.id, lockedBatch.id));

        await tx
          .update(events)
          .set({ status: nextEventStatus })
          .where(eq(events.id, lockedEvent.id));

        const shortfallNotes = hasShortfall
          ? (input.body.shortfallNotes?.trim() ?? null)
          : null;
        const shortfallCount = hasShortfall ? input.body.shortfallCount : 0;

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: lockedEvent.id,
          action: 'BATCH_RECEIVED',
          actorId: input.captainId,
          metadata: {
            batchId: lockedBatch.id,
            fromEventStatus: lockedEvent.status,
            toEventStatus: nextEventStatus,
            fromBatchStatus: lockedBatch.status,
            toBatchStatus: nextBatchStatus,
            confirmedPackIds: input.body.confirmedPackIds,
            allPacksConfirmed: input.body.allPacksConfirmed && allChecked,
            shortfallCount,
            shortfallNotes,
            receivedByCaptainId: input.captainId,
            receivedAt: input.now.toISOString(),
            simulated: true,
          },
        });

        return {
          simulated: true,
          eventId: lockedEvent.id,
          batchId: lockedBatch.id,
          batchStatus: nextBatchStatus,
          eventStatus: nextEventStatus,
          receivedByCaptainId: input.captainId,
          receivedAt: input.now.toISOString(),
          allPacksConfirmed: input.body.allPacksConfirmed && allChecked,
          shortfallCount,
          shortfallNotes,
        };
      });
    },

    async getReconciliation(
      input,
    ): Promise<CaptainReconciliationResponse | null> {
      const [eventRow] = await database
        .select({
          eventId: events.id,
          eventStatus: events.status,
          batchId: eventBatches.id,
          batchStatus: eventBatches.status,
          batchLockedCount: eventBatches.lockedCount,
        })
        .from(events)
        .leftJoin(eventBatches, eq(eventBatches.eventId, events.id))
        .where(eq(events.id, input.eventId))
        .limit(1);

      if (!eventRow) return null;

      if (!input.isAdmin) {
        const [assignment] = await database
          .select({ id: eventCaptains.id })
          .from(eventCaptains)
          .where(
            and(
              eq(eventCaptains.eventId, input.eventId),
              eq(eventCaptains.captainId, input.captainId),
            ),
          )
          .limit(1);
        if (!assignment) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'You are not assigned as captain for this event',
          );
        }
      }

      const items = await computeManifestItems(database, input.eventId);
      const locked = items.reduce((s, i) => s + i.orderedCount, 0);
      const collected = items.reduce((s, i) => s + i.collectedCount, 0);
      const unclaimed = Math.max(0, locked - collected);

      const [receivedLog] = await database
        .select({ metadata: auditLogs.metadata })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.entity, 'event'),
            eq(auditLogs.entityId, input.eventId),
            eq(auditLogs.action, 'BATCH_RECEIVED'),
          ),
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(1);

      const [closedLog] = await database
        .select({ actorId: auditLogs.actorId, createdAt: auditLogs.createdAt })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.entity, 'event'),
            eq(auditLogs.entityId, input.eventId),
            eq(auditLogs.action, 'SHIFT_CLOSED'),
          ),
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(1);

      const shortfallCount =
        typeof receivedLog?.metadata?.['shortfallCount'] === 'number'
          ? receivedLog.metadata['shortfallCount']
          : 0;
      const shortfallNotes =
        typeof receivedLog?.metadata?.['shortfallNotes'] === 'string'
          ? receivedLog.metadata['shortfallNotes']
          : null;

      const received =
        eventRow.batchLockedCount !== null
          ? Math.max(0, eventRow.batchLockedCount - shortfallCount)
          : 0;
      const balanced = received === collected + unclaimed;

      const incidents: ReconciliationIncident[] = [];
      if (shortfallCount > 0) {
        incidents.push({
          code: 'RECEIPT_SHORTFALL',
          message:
            shortfallNotes ?? `${shortfallCount} pack(s) reported missing`,
          count: shortfallCount,
        });
      }
      if (eventRow.batchId !== null && !balanced) {
        const diff = Math.abs(received - (collected + unclaimed));
        incidents.push({
          code: 'RECONCILIATION_MISMATCH',
          message: `Received (${received}) does not equal collected (${collected}) + unclaimed (${unclaimed}).`,
          count: diff,
        });
      }

      return {
        eventId: eventRow.eventId,
        batchId: eventRow.batchId,
        batchStatus: eventRow.batchStatus,
        eventStatus: eventRow.eventStatus,
        received,
        locked,
        collected,
        unclaimed,
        balanced,
        canCloseShift: eventRow.batchStatus === 'RECEIVED' && balanced,
        shortfallCount,
        shortfallNotes,
        incidents,
        closedAt: closedLog?.createdAt.toISOString() ?? null,
        closedByCaptainId: closedLog?.actorId ?? null,
      };
    },

    async closeShiftTransaction(input): Promise<CloseShiftResponse> {
      return database.transaction(async (tx) => {
        const [lockedEvent] = await tx
          .select({ id: events.id, status: events.status })
          .from(events)
          .where(eq(events.id, input.eventId))
          .for('update')
          .limit(1);

        if (!lockedEvent) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }

        if (!input.isAdmin) {
          const [assignment] = await tx
            .select({ id: eventCaptains.id })
            .from(eventCaptains)
            .where(
              and(
                eq(eventCaptains.eventId, input.eventId),
                eq(eventCaptains.captainId, input.captainId),
              ),
            )
            .limit(1);
          if (!assignment) {
            throw new AppError(
              403,
              'FORBIDDEN',
              'You are not assigned as captain for this event',
            );
          }
        }

        const [lockedBatch] = await tx
          .select({
            id: eventBatches.id,
            status: eventBatches.status,
            lockedCount: eventBatches.lockedCount,
          })
          .from(eventBatches)
          .where(eq(eventBatches.eventId, input.eventId))
          .for('update')
          .limit(1);

        if (!lockedBatch) {
          throw new AppError(
            409,
            'BATCH_NOT_FOUND',
            'No batch order exists for this event',
          );
        }

        const nextBatchStatus = transitionBatch(
          lockedBatch.status,
          'COMPLETED',
        );
        let nextEventStatus: EventStatus = lockedEvent.status;
        if (nextEventStatus === 'RECEIVED') {
          nextEventStatus = transition(nextEventStatus, 'DISTRIBUTING');
        }
        nextEventStatus = transition(nextEventStatus, 'COMPLETED');

        const items = await computeManifestItems(
          tx as unknown as typeof defaultDb,
          input.eventId,
        );
        const locked = items.reduce((s, i) => s + i.orderedCount, 0);
        const collected = items.reduce((s, i) => s + i.collectedCount, 0);
        const unclaimed = Math.max(0, locked - collected);

        const [receivedLog] = await tx
          .select({ metadata: auditLogs.metadata })
          .from(auditLogs)
          .where(
            and(
              eq(auditLogs.entity, 'event'),
              eq(auditLogs.entityId, input.eventId),
              eq(auditLogs.action, 'BATCH_RECEIVED'),
            ),
          )
          .orderBy(desc(auditLogs.createdAt))
          .limit(1);

        const shortfallCount =
          typeof receivedLog?.metadata?.['shortfallCount'] === 'number'
            ? receivedLog.metadata['shortfallCount']
            : 0;
        const received = Math.max(0, lockedBatch.lockedCount - shortfallCount);

        if (received !== collected + unclaimed) {
          throw new AppError(
            409,
            'RECONCILIATION_MISMATCH',
            `Cannot close shift: received (${received}) must equal collected (${collected}) + unclaimed (${unclaimed}).`,
            { received, collected, unclaimed, shortfallCount },
          );
        }

        await tx
          .update(eventBatches)
          .set({ status: nextBatchStatus })
          .where(eq(eventBatches.id, lockedBatch.id));

        await tx
          .update(events)
          .set({ status: nextEventStatus })
          .where(eq(events.id, lockedEvent.id));

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: lockedEvent.id,
          action: 'SHIFT_CLOSED',
          actorId: input.captainId,
          metadata: {
            batchId: lockedBatch.id,
            received,
            collected,
            unclaimed,
            shortfallCount,
            closedByCaptainId: input.captainId,
            closedAt: input.now.toISOString(),
            simulated: true,
          },
        });

        return {
          simulated: true,
          eventId: lockedEvent.id,
          batchId: lockedBatch.id,
          batchStatus: nextBatchStatus,
          eventStatus: nextEventStatus,
          received,
          collected,
          unclaimed,
          closedAt: input.now.toISOString(),
          closedByCaptainId: input.captainId,
        };
      });
    },

    async getManifestAndPickupsExport(input) {
      const [eventRow] = await database
        .select({ id: events.id, name: events.name })
        .from(events)
        .where(eq(events.id, input.eventId))
        .limit(1);
      if (!eventRow) return null;

      if (!input.isAdmin) {
        const [assignment] = await database
          .select({ id: eventCaptains.id })
          .from(eventCaptains)
          .where(
            and(
              eq(eventCaptains.eventId, input.eventId),
              eq(eventCaptains.captainId, input.captainId),
            ),
          )
          .limit(1);
        if (!assignment) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'You are not assigned as captain for this event',
          );
        }
      }

      const manifest = await computeManifestItems(database, input.eventId);

      const pickupRows = await database
        .select({
          mealName: meals.name,
          isVeg: meals.isVeg,
          participantStatus: participants.status,
          captainId: pickupRecords.captainId,
          scannedAt: pickupRecords.scannedAt,
        })
        .from(participants)
        .innerJoin(meals, eq(meals.id, participants.mealId))
        .leftJoin(pickupPasses, eq(pickupPasses.participantId, participants.id))
        .leftJoin(pickupRecords, eq(pickupRecords.passId, pickupPasses.id))
        .where(
          and(
            eq(participants.eventId, input.eventId),
            inArray(participants.status, ['LOCKED', 'COLLECTED']),
          ),
        );

      return {
        eventName: eventRow.name,
        manifest,
        pickups: pickupRows.map((row) => ({
          mealName: row.mealName,
          isVeg: row.isVeg,
          participantStatus: row.participantStatus,
          captainId: row.captainId,
          collectedAt: row.scannedAt?.toISOString() ?? null,
        })),
      };
    },
  };
}
