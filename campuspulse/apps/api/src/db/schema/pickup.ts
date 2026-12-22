import { sql } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { pickupPassStatusEnum } from './enums.js';
import { events } from './events.js';
import { participants } from './participants.js';
import { users } from './users.js';

export const pickupPasses = pgTable(
  'pickup_passes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    status: pickupPassStatusEnum('status').notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('pickup_passes_active_participant_unique')
      .on(table.participantId)
      .where(sql`${table.status} = 'ACTIVE'`),
    index('pickup_passes_participant_id_idx').on(table.participantId),
    index('pickup_passes_event_id_idx').on(table.eventId),
  ],
);

export const pickupRecords = pgTable(
  'pickup_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    passId: uuid('pass_id')
      .notNull()
      .unique()
      .references(() => pickupPasses.id, { onDelete: 'cascade' }),
    captainId: uuid('captain_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    scannedAt: timestamp('scanned_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('pickup_records_pass_id_idx').on(table.passId),
    index('pickup_records_captain_id_idx').on(table.captainId),
  ],
);
