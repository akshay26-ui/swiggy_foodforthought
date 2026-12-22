import type { TierPrice, VendorBidDetails } from '@campuspulse/shared';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { quoteStatusEnum } from './enums.js';
import { events } from './events.js';

export const restaurants = pgTable('restaurants', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  rating: numeric('rating', { precision: 3, scale: 2 }),
  capacity: integer('capacity').notNull(),
  isSimulated: boolean('is_simulated').notNull().default(true),
});

export const restaurantQuotes = pgTable(
  'restaurant_quotes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    status: quoteStatusEnum('status').notNull().default('PENDING'),
    tierPrices: jsonb('tier_prices').$type<TierPrice[]>().notNull(),
    validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
    score: numeric('score', { precision: 5, scale: 2 }),
    details: jsonb('details').$type<VendorBidDetails>(),
    isSimulated: boolean('is_simulated').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('restaurant_quotes_event_id_idx').on(table.eventId),
    index('restaurant_quotes_restaurant_id_idx').on(table.restaurantId),
  ],
);

export const meals = pgTable(
  'meals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    restaurantId: uuid('restaurant_id')
      .notNull()
      .references(() => restaurants.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    price: integer('price').notNull(),
    isVeg: boolean('is_veg').notNull().default(true),
    portion: text('portion'),
  },
  (table) => [index('meals_restaurant_id_idx').on(table.restaurantId)],
);
