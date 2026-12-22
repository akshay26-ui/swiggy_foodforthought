import { randomBytes } from 'node:crypto';
import type { DemoResetClearedCounts, EventStatus } from '@campuspulse/shared';
import bcrypt from 'bcryptjs';
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { db as defaultDb } from '../../db/client.js';
import {
  auditLogs,
  eventBatches,
  eventCaptains,
  eventConfigs,
  eventMenuItems,
  events,
  mealSlots,
  orders,
  participants,
  payments,
  pickupPasses,
  pickupRecords,
  rescueItems,
  restaurantQuotes,
  rfqs,
  users,
} from '../../db/schema/index.js';
import {
  DEMO_CAMPUS,
  DEMO_PASSWORD,
  SEED_CAPTAINS,
  SEED_EVENT,
  makeSeedId,
} from '../../db/seed/data.js';
import { AppError } from '../../utils/errors.js';

export interface ResetDemoResult {
  eventId: string;
  eventName: string;
  status: EventStatus;
  clearedCounts: DemoResetClearedCounts;
}

export interface FastForwardRepoResult {
  eventId: string;
  eventStatus: EventStatus;
  targetParticipants: number;
  previousLockedCount: number;
  addedLockedCount: number;
  lockedCount: number;
  lastLocked: {
    participantId: string;
    userId: string;
    paymentId: string;
  } | null;
}

export interface DemoRepository {
  resetHackNightEvent(input: {
    actorId: string;
    now: Date;
  }): Promise<ResetDemoResult>;
  fastForwardLockedParticipants(input: {
    eventId: string;
    targetLockedCount: number;
    actorId: string;
    now: Date;
  }): Promise<FastForwardRepoResult>;
}

export function createDrizzleDemoRepository(
  database: typeof defaultDb,
): DemoRepository {
  return {
    async resetHackNightEvent(input): Promise<ResetDemoResult> {
      return database.transaction(async (tx) => {
        const eventId = SEED_EVENT.id;

        // Collect dependent IDs first for clean, counted deletions.
        const participantRows = await tx
          .select({ id: participants.id })
          .from(participants)
          .where(eq(participants.eventId, eventId));
        const participantIds = participantRows.map((r) => r.id);

        const passRows = await tx
          .select({ id: pickupPasses.id })
          .from(pickupPasses)
          .where(eq(pickupPasses.eventId, eventId));
        const passIds = passRows.map((r) => r.id);

        const batchRows = await tx
          .select({ id: eventBatches.id })
          .from(eventBatches)
          .where(eq(eventBatches.eventId, eventId));
        const batchIds = batchRows.map((r) => r.id);

        const deletedPickupRecords =
          passIds.length > 0
            ? await tx
                .delete(pickupRecords)
                .where(inArray(pickupRecords.passId, passIds))
                .returning({ id: pickupRecords.id })
            : [];

        const deletedPasses = await tx
          .delete(pickupPasses)
          .where(eq(pickupPasses.eventId, eventId))
          .returning({ id: pickupPasses.id });

        const deletedPayments =
          participantIds.length > 0
            ? await tx
                .delete(payments)
                .where(inArray(payments.participantId, participantIds))
                .returning({ id: payments.id })
            : [];

        const deletedParticipants = await tx
          .delete(participants)
          .where(eq(participants.eventId, eventId))
          .returning({ id: participants.id });

        const deletedOrders =
          batchIds.length > 0
            ? await tx
                .delete(orders)
                .where(inArray(orders.batchId, batchIds))
                .returning({ id: orders.id })
            : [];

        const deletedBatches = await tx
          .delete(eventBatches)
          .where(eq(eventBatches.eventId, eventId))
          .returning({ id: eventBatches.id });

        const deletedRescueItems = await tx
          .delete(rescueItems)
          .where(eq(rescueItems.eventId, eventId))
          .returning({ id: rescueItems.id });

        const deletedMenuItems = await tx
          .delete(eventMenuItems)
          .where(eq(eventMenuItems.eventId, eventId))
          .returning({ mealId: eventMenuItems.mealId });

        const deletedQuotes = await tx
          .delete(restaurantQuotes)
          .where(eq(restaurantQuotes.eventId, eventId))
          .returning({ id: restaurantQuotes.id });

        const deletedRfqs = await tx
          .delete(rfqs)
          .where(eq(rfqs.eventId, eventId))
          .returning({ id: rfqs.id });

        const deletedAuditLogs = await tx
          .delete(auditLogs)
          .where(
            sql`${auditLogs.entityId} = ${eventId} OR ${auditLogs.metadata}->>'eventId' = ${eventId}`,
          )
          .returning({ id: auditLogs.id });

        // Restore HackNight 2027 row, config, meal slot, and captain assignments.
        await tx
          .insert(events)
          .values({
            id: SEED_EVENT.id,
            organiserId: SEED_EVENT.organiserId,
            name: SEED_EVENT.name,
            venue: SEED_EVENT.venue,
            eventDate: SEED_EVENT.eventDate,
            status: 'DRAFT',
            shareToken: null,
          })
          .onConflictDoUpdate({
            target: events.id,
            set: {
              organiserId: SEED_EVENT.organiserId,
              name: SEED_EVENT.name,
              venue: SEED_EVENT.venue,
              eventDate: SEED_EVENT.eventDate,
              status: 'DRAFT',
              shareToken: null,
            },
          });

        await tx
          .insert(eventConfigs)
          .values({
            eventId: SEED_EVENT.id,
            budgetPerPerson: SEED_EVENT.config.budgetPerPerson,
            expectedParticipants: SEED_EVENT.config.expectedParticipants,
            targetParticipants: SEED_EVENT.config.targetParticipants,
            minThreshold: SEED_EVENT.config.minThreshold,
            selectionDeadline: SEED_EVENT.config.selectionDeadline,
            autoOrderEnabled: SEED_EVENT.config.autoOrderEnabled,
            vegNonvegSplit: SEED_EVENT.config.vegNonvegSplit,
            deliveryTime: SEED_EVENT.config.deliveryTime,
            sponsorContribution: SEED_EVENT.config.sponsorContribution,
          })
          .onConflictDoUpdate({
            target: eventConfigs.eventId,
            set: {
              budgetPerPerson: SEED_EVENT.config.budgetPerPerson,
              expectedParticipants: SEED_EVENT.config.expectedParticipants,
              targetParticipants: SEED_EVENT.config.targetParticipants,
              minThreshold: SEED_EVENT.config.minThreshold,
              selectionDeadline: SEED_EVENT.config.selectionDeadline,
              autoOrderEnabled: SEED_EVENT.config.autoOrderEnabled,
              vegNonvegSplit: SEED_EVENT.config.vegNonvegSplit,
              deliveryTime: SEED_EVENT.config.deliveryTime,
              sponsorContribution: SEED_EVENT.config.sponsorContribution,
            },
          });

        await tx.delete(mealSlots).where(eq(mealSlots.eventId, eventId));
        await tx
          .insert(mealSlots)
          .values({
            id: SEED_EVENT.mealSlot.id,
            eventId: SEED_EVENT.id,
            slot: SEED_EVENT.mealSlot.slot,
            deliveryTime: SEED_EVENT.mealSlot.deliveryTime,
          })
          .onConflictDoNothing();

        if (SEED_CAPTAINS.length > 0) {
          await tx
            .insert(eventCaptains)
            .values(
              SEED_CAPTAINS.map((captain) => ({
                eventId: SEED_EVENT.id,
                captainId: captain.id,
              })),
            )
            .onConflictDoNothing();
        }

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: eventId,
          action: 'DEMO_EVENT_RESET',
          actorId: input.actorId,
          metadata: {
            simulated: true,
            resetAt: input.now.toISOString(),
          },
        });

        return {
          eventId,
          eventName: SEED_EVENT.name,
          status: 'DRAFT',
          clearedCounts: {
            participants: deletedParticipants.length,
            payments: deletedPayments.length,
            pickupPasses: deletedPasses.length,
            pickupRecords: deletedPickupRecords.length,
            rescueItems: deletedRescueItems.length,
            orders: deletedOrders.length,
            batches: deletedBatches.length,
            quotes: deletedQuotes.length,
            rfqs: deletedRfqs.length,
            menuItems: deletedMenuItems.length,
            auditLogs: deletedAuditLogs.length,
          },
        };
      });
    },

    async fastForwardLockedParticipants(input): Promise<FastForwardRepoResult> {
      return database.transaction(async (tx) => {
        const [lockedEvent] = await tx
          .select({
            id: events.id,
            status: events.status,
          })
          .from(events)
          .where(eq(events.id, input.eventId))
          .for('update')
          .limit(1);

        if (!lockedEvent) {
          throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
        }

        if (lockedEvent.status !== 'LOCKING') {
          throw new AppError(
            409,
            'INVALID_STATE',
            `Event must be in LOCKING state to fast-forward simulated payments (current status: ${lockedEvent.status})`,
          );
        }

        const [config] = await tx
          .select({
            budgetPerPerson: eventConfigs.budgetPerPerson,
            targetParticipants: eventConfigs.targetParticipants,
          })
          .from(eventConfigs)
          .where(eq(eventConfigs.eventId, input.eventId))
          .limit(1);

        if (!config) {
          throw new AppError(
            404,
            'EVENT_CONFIG_NOT_FOUND',
            'Event configuration not found',
          );
        }

        const approvedMenu = await tx
          .select({ mealId: eventMenuItems.mealId })
          .from(eventMenuItems)
          .where(
            and(
              eq(eventMenuItems.eventId, input.eventId),
              eq(eventMenuItems.approved, true),
            ),
          );

        if (approvedMenu.length === 0) {
          throw new AppError(
            409,
            'NO_APPROVED_MENU',
            'Approve a vendor quote and at least one menu item before fast-forwarding payments',
          );
        }

        const existingParticipants = await tx
          .select({
            id: participants.id,
            userId: participants.userId,
            status: participants.status,
          })
          .from(participants)
          .where(eq(participants.eventId, input.eventId));

        const alreadyLocked = existingParticipants.filter(
          (p) => p.status === 'LOCKED' || p.status === 'COLLECTED',
        );
        const previousLockedCount = alreadyLocked.length;
        const needed = input.targetLockedCount - previousLockedCount;

        if (needed <= 0) {
          return {
            eventId: input.eventId,
            eventStatus: lockedEvent.status,
            targetParticipants: config.targetParticipants,
            previousLockedCount,
            addedLockedCount: 0,
            lockedCount: previousLockedCount,
            lastLocked: null,
          };
        }

        const existingUserIds = new Set(
          existingParticipants.map((p) => p.userId),
        );

        // First reuse available student users not yet locked for this event.
        const availableUsers = await tx
          .select({ id: users.id })
          .from(users)
          .where(
            existingUserIds.size > 0
              ? and(
                  eq(users.role, 'STUDENT'),
                  notInArray(users.id, [...existingUserIds]),
                )
              : eq(users.role, 'STUDENT'),
          );

        const usersToLock: string[] = availableUsers
          .slice(0, needed)
          .map((u) => u.id);

        // Seed only has 40 demo students; create deterministic synthetic student
        // accounts when fast-forwarding to higher targets (e.g. 94 or 150).
        const shortfall = needed - usersToLock.length;
        if (shortfall > 0) {
          const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 4);
          const syntheticUsers: Array<{
            id: string;
            name: string;
            email: string;
            passwordHash: string;
            role: 'STUDENT';
            campus: string;
          }> = [];

          for (let i = 1; i <= shortfall; i += 1) {
            const idx = String(i + 40).padStart(3, '0');
            const email = `demo-student-${idx}@campuspulse.demo`;
            const id = makeSeedId(`user:demo-ff:${idx}`);
            if (!existingUserIds.has(id) && !usersToLock.includes(id)) {
              syntheticUsers.push({
                id,
                name: `Demo Student ${idx}`,
                email,
                passwordHash,
                role: 'STUDENT',
                campus: DEMO_CAMPUS,
              });
            }
          }

          if (syntheticUsers.length > 0) {
            await tx.insert(users).values(syntheticUsers).onConflictDoNothing();
            for (const user of syntheticUsers) {
              usersToLock.push(user.id);
            }
          }
        }

        let lastLocked: FastForwardRepoResult['lastLocked'] = null;
        let addedLockedCount = 0;

        for (let i = 0; i < usersToLock.length; i += 1) {
          const userId = usersToLock[i]!;
          const mealId = approvedMenu[i % approvedMenu.length]!.mealId;

          const [participant] = await tx
            .insert(participants)
            .values({
              eventId: input.eventId,
              userId,
              mealId,
              status: 'LOCKED',
            })
            .onConflictDoUpdate({
              target: [participants.eventId, participants.userId],
              set: {
                mealId,
                status: 'LOCKED',
              },
            })
            .returning({ id: participants.id });

          if (!participant) continue;

          const idempotencyKey = `demo-ff-${input.eventId}-${userId}`;
          const providerRef = `sim_ff_${randomBytes(6).toString('hex')}`;

          const [payment] = await tx
            .insert(payments)
            .values({
              participantId: participant.id,
              amount: config.budgetPerPerson,
              status: 'SUCCESS',
              idempotencyKey,
              providerRef,
              isSimulated: true,
            })
            .onConflictDoNothing()
            .returning({ id: payments.id });

          addedLockedCount += 1;
          lastLocked = {
            participantId: participant.id,
            userId,
            paymentId: payment?.id ?? idempotencyKey,
          };
        }

        const lockedCount = previousLockedCount + addedLockedCount;

        await tx.insert(auditLogs).values({
          entity: 'event',
          entityId: input.eventId,
          action: 'DEMO_FAST_FORWARD',
          actorId: input.actorId,
          metadata: {
            simulated: true,
            provider: 'SIMULATED_PAYMENT',
            previousLockedCount,
            addedLockedCount,
            lockedCount,
            targetLockedCount: input.targetLockedCount,
            occurredAt: input.now.toISOString(),
          },
        });

        return {
          eventId: input.eventId,
          eventStatus: lockedEvent.status,
          targetParticipants: config.targetParticipants,
          previousLockedCount,
          addedLockedCount,
          lockedCount,
          lastLocked,
        };
      });
    },
  };
}
