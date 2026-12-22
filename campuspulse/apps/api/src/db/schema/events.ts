import type { VegNonVegSplit } from '@campuspulse/shared';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { eventStatusEnum, mealSlotEnum } from './enums.js';
import { meals } from './restaurants.js';
import { users } from './users.js';

export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organiserId: uuid('organiser_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    venue: text('venue').notNull(),
    eventDate: timestamp('event_date', { withTimezone: true }).notNull(),
    status: eventStatusEnum('status').notNull().default('DRAFT'),
    shareToken: text('share_token').unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('events_organiser_id_idx').on(table.organiserId)],
);

export const eventConfigs = pgTable('event_configs', {
  eventId: uuid('event_id')
    .primaryKey()
    .references(() => events.id, { onDelete: 'cascade' }),
  budgetPerPerson: integer('budget_per_person').notNull(),
  expectedParticipants: integer('expected_participants'),
  targetParticipants: integer('target_participants').notNull(),
  minThreshold: integer('min_threshold').notNull(),
  selectionDeadline: timestamp('selection_deadline', {
    withTimezone: true,
  }).notNull(),
  autoOrderEnabled: boolean('auto_order_enabled').notNull().default(false),
  vegNonvegSplit: jsonb('veg_nonveg_split').$type<VegNonVegSplit>(),
  deliveryTime: text('delivery_time').notNull(),
  sponsorContribution: integer('sponsor_contribution').notNull().default(0),
});

export const mealSlots = pgTable(
  'meal_slots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    slot: mealSlotEnum('slot').notNull(),
    deliveryTime: text('delivery_time').notNull(),
  },
  (table) => [index('meal_slots_event_id_idx').on(table.eventId)],
);

export const eventMenuItems = pgTable(
  'event_menu_items',
  {
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    mealId: uuid('meal_id')
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    approved: boolean('approved').notNull().default(false),
  },
  (table) => [
    unique('event_menu_items_event_meal_unique').on(
      table.eventId,
      table.mealId,
    ),
    index('event_menu_items_event_id_idx').on(table.eventId),
    index('event_menu_items_meal_id_idx').on(table.mealId),
  ],
);

export const eventCaptains = pgTable(
  'event_captains',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    captainId: uuid('captain_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    assignedAt: timestamp('assigned_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    unique('event_captains_event_captain_unique').on(
      table.eventId,
      table.captainId,
    ),
    index('event_captains_event_id_idx').on(table.eventId),
    index('event_captains_captain_id_idx').on(table.captainId),
  ],
);
