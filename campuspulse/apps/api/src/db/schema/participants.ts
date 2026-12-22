import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { participantStatusEnum, paymentStatusEnum } from './enums.js';
import { events } from './events.js';
import { meals } from './restaurants.js';
import { users } from './users.js';

export const participants = pgTable(
  'participants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mealId: uuid('meal_id').references(() => meals.id, {
      onDelete: 'set null',
    }),
    status: participantStatusEnum('status').notNull().default('REGISTERED'),
  },
  (table) => [
    unique('participants_event_user_unique').on(table.eventId, table.userId),
    index('participants_event_id_idx').on(table.eventId),
    index('participants_user_id_idx').on(table.userId),
    index('participants_meal_id_idx').on(table.mealId),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    participantId: uuid('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    status: paymentStatusEnum('status').notNull().default('PENDING'),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    providerRef: text('provider_ref'),
    isSimulated: boolean('is_simulated').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('payments_participant_id_idx').on(table.participantId)],
);
