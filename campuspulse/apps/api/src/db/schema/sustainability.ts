import type { RescueChecklist } from '@campuspulse/shared';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { rescueEligibilityStatusEnum } from './enums.js';
import { events } from './events.js';
import { meals } from './restaurants.js';
import { users } from './users.js';

export const pantryGroups = pgTable(
  'pantry_groups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
  },
  (table) => [index('pantry_groups_owner_id_idx').on(table.ownerId)],
);

export const pantryItems = pgTable(
  'pantry_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => pantryGroups.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    quantity: integer('quantity').notNull().default(0),
    reorderPoint: integer('reorder_point').notNull().default(0),
    unit: text('unit').notNull(),
  },
  (table) => [index('pantry_items_group_id_idx').on(table.groupId)],
);

export const rescueItems = pgTable(
  'rescue_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    mealId: uuid('meal_id').references(() => meals.id, {
      onDelete: 'set null',
    }),
    quantity: integer('quantity').notNull(),
    eligibilityStatus: rescueEligibilityStatusEnum('eligibility_status')
      .notNull()
      .default('PENDING'),
    checklist: jsonb('checklist').$type<RescueChecklist>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('rescue_items_event_id_idx').on(table.eventId),
    index('rescue_items_meal_id_idx').on(table.mealId),
  ],
);
