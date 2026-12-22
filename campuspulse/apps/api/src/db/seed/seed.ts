import bcrypt from 'bcryptjs';
import type { db as defaultDb } from '../client.js';
import {
  eventCaptains,
  eventConfigs,
  events,
  meals,
  mealSlots,
  pantryGroups,
  pantryItems,
  restaurants,
  users,
} from '../schema/index.js';
import {
  DEMO_PASSWORD,
  SEED_EVENT,
  SEED_PANTRY_GROUP,
  SEED_RESTAURANTS,
  SEED_USERS,
} from './data.js';

export type SeedDatabaseClient = typeof defaultDb;

export interface SeedSummary {
  users: number;
  restaurants: number;
  meals: number;
  events: number;
  captainAssignments: number;
  pantryGroups: number;
  pantryItems: number;
}

const BCRYPT_ROUNDS = 10;

export async function hashDemoPassword(
  password: string = DEMO_PASSWORD,
): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Idempotently seeds demo data using deterministic UUIDs and
 * ON CONFLICT DO NOTHING so repeated executions never duplicate rows.
 */
export async function seedDatabase(
  database: SeedDatabaseClient,
): Promise<SeedSummary> {
  const passwordHash = await hashDemoPassword(DEMO_PASSWORD);
  const allMeals = SEED_RESTAURANTS.flatMap((restaurant) => restaurant.meals);
  const seededCaptains = SEED_USERS.filter((user) => user.role === 'CAPTAIN');

  await database.transaction(async (tx) => {
    await tx
      .insert(users)
      .values(
        SEED_USERS.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          passwordHash,
          role: user.role,
          campus: user.campus,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(restaurants)
      .values(
        SEED_RESTAURANTS.map((restaurant) => ({
          id: restaurant.id,
          name: restaurant.name,
          rating: restaurant.rating,
          capacity: restaurant.capacity,
          isSimulated: restaurant.isSimulated,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(meals)
      .values(
        allMeals.map((meal) => ({
          id: meal.id,
          restaurantId: meal.restaurantId,
          name: meal.name,
          description: meal.description,
          price: meal.price,
          isVeg: meal.isVeg,
          portion: meal.portion,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(events)
      .values({
        id: SEED_EVENT.id,
        organiserId: SEED_EVENT.organiserId,
        name: SEED_EVENT.name,
        venue: SEED_EVENT.venue,
        eventDate: SEED_EVENT.eventDate,
        status: SEED_EVENT.status,
      })
      .onConflictDoNothing();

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
      .onConflictDoNothing();

    await tx
      .insert(mealSlots)
      .values({
        id: SEED_EVENT.mealSlot.id,
        eventId: SEED_EVENT.id,
        slot: SEED_EVENT.mealSlot.slot,
        deliveryTime: SEED_EVENT.mealSlot.deliveryTime,
      })
      .onConflictDoNothing();

    if (seededCaptains.length > 0) {
      await tx
        .insert(eventCaptains)
        .values(
          seededCaptains.map((captain) => ({
            eventId: SEED_EVENT.id,
            captainId: captain.id,
          })),
        )
        .onConflictDoNothing();
    }

    await tx
      .insert(pantryGroups)
      .values({
        id: SEED_PANTRY_GROUP.id,
        name: SEED_PANTRY_GROUP.name,
        ownerId: SEED_PANTRY_GROUP.ownerId,
      })
      .onConflictDoNothing();

    await tx
      .insert(pantryItems)
      .values(
        SEED_PANTRY_GROUP.items.map((item) => ({
          id: item.id,
          groupId: SEED_PANTRY_GROUP.id,
          name: item.name,
          quantity: item.quantity,
          reorderPoint: item.reorderPoint,
          unit: item.unit,
        })),
      )
      .onConflictDoNothing();
  });

  return {
    users: SEED_USERS.length,
    restaurants: SEED_RESTAURANTS.length,
    meals: allMeals.length,
    events: 1,
    captainAssignments: seededCaptains.length,
    pantryGroups: 1,
    pantryItems: SEED_PANTRY_GROUP.items.length,
  };
}
