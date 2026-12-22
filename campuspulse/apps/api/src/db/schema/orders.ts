import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { batchStatusEnum } from './enums.js';
import { events } from './events.js';
import { restaurants } from './restaurants.js';

export const eventBatches = pgTable(
  'event_batches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .unique()
      .references(() => events.id, { onDelete: 'cascade' }),
    batchKey: text('batch_key').notNull().unique(),
    lockedCount: integer('locked_count').notNull(),
    finalTierPrice: integer('final_tier_price').notNull(),
    status: batchStatusEnum('status').notNull().default('PENDING'),
    placedAt: timestamp('placed_at', { withTimezone: true }),
  },
  (table) => [index('event_batches_event_id_idx').on(table.eventId)],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => eventBatches.id, { onDelete: 'cascade' }),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'restrict' }),
    externalRef: text('external_ref'),
    status: text('status').notNull(),
    isSimulated: boolean('is_simulated').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('orders_batch_id_idx').on(table.batchId),
    index('orders_restaurant_id_idx').on(table.restaurantId),
  ],
);
