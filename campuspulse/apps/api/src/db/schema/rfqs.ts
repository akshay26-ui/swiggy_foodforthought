import type { RfqPayload } from '@campuspulse/shared';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { events } from './events.js';

export const rfqs = pgTable(
  'rfqs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .unique()
      .references(() => events.id, { onDelete: 'cascade' }),
    payload: jsonb('payload').$type<RfqPayload>().notNull(),
    isSimulated: boolean('is_simulated').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('rfqs_event_id_idx').on(table.eventId)],
);
