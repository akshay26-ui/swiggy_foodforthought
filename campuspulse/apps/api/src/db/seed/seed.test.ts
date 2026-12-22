import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import {
  DEMO_PASSWORD,
  makeSeedId,
  SEED_EVENT,
  SEED_PANTRY_GROUP,
  SEED_RESTAURANTS,
  SEED_USERS,
} from './data.js';
import {
  hashDemoPassword,
  seedDatabase,
  type SeedDatabaseClient,
} from './seed.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('seed data', () => {
  it('generates deterministic unique UUIDs', () => {
    expect(makeSeedId('event:hacknight-2027')).toBe(
      makeSeedId('event:hacknight-2027'),
    );
    expect(makeSeedId('event:a')).not.toBe(makeSeedId('event:b'));
    expect(SEED_EVENT.id).toMatch(UUID_REGEX);

    const allIds = [
      ...SEED_USERS.map((u) => u.id),
      ...SEED_RESTAURANTS.map((r) => r.id),
      ...SEED_RESTAURANTS.flatMap((r) => r.meals.map((m) => m.id)),
      SEED_EVENT.id,
      SEED_EVENT.mealSlot.id,
      SEED_PANTRY_GROUP.id,
      ...SEED_PANTRY_GROUP.items.map((i) => i.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const id of allIds) {
      expect(id).toMatch(UUID_REGEX);
    }
  });

  it('defines 5 simulated restaurants with 4–6 veg/non-veg meals priced ₹120–₹180', () => {
    expect(SEED_RESTAURANTS).toHaveLength(5);
    for (const restaurant of SEED_RESTAURANTS) {
      expect(restaurant.isSimulated).toBe(true);
      expect(restaurant.meals.length).toBeGreaterThanOrEqual(4);
      expect(restaurant.meals.length).toBeLessThanOrEqual(6);
      expect(restaurant.meals.some((m) => m.isVeg)).toBe(true);
      expect(restaurant.meals.some((m) => !m.isVeg)).toBe(true);
      for (const meal of restaurant.meals) {
        expect(meal.price).toBeGreaterThanOrEqual(120);
        expect(meal.price).toBeLessThanOrEqual(180);
      }
    }

    const allMeals = SEED_RESTAURANTS.flatMap((r) => r.meals);
    expect(
      allMeals.some((m) => m.name === 'Paneer Thali' && m.price === 140),
    ).toBe(true);
    expect(
      allMeals.some((m) => m.name === 'Masala Dosa Combo' && m.price === 130),
    ).toBe(true);
    expect(
      allMeals.some(
        (m) => m.name === 'Paneer Biryani Combo' && m.price === 170,
      ),
    ).toBe(true);
  });

  it('defines 1 organiser, 40 students, 2 captains, and 1 admin with unique emails', () => {
    const countRole = (role: string): number =>
      SEED_USERS.filter((u) => u.role === role).length;

    expect(countRole('ORGANISER')).toBe(1);
    expect(countRole('STUDENT')).toBe(40);
    expect(countRole('CAPTAIN')).toBe(2);
    expect(countRole('PANTRY_MANAGER')).toBe(1);
    expect(countRole('ADMIN')).toBe(1);
    expect(SEED_USERS).toHaveLength(45);
    expect(new Set(SEED_USERS.map((u) => u.email)).size).toBe(45);
  });

  it('matches HackNight 2027 config values from CONTEXT.md', () => {
    expect(SEED_EVENT.name).toBe('HackNight 2027');
    expect(SEED_EVENT.status).toBe('DRAFT');
    expect(SEED_EVENT.config.budgetPerPerson).toBe(150);
    expect(SEED_EVENT.config.targetParticipants).toBe(150);
    expect(SEED_EVENT.config.minThreshold).toBe(50);
    expect(SEED_EVENT.config.deliveryTime).toBe('20:45');
    expect(SEED_EVENT.mealSlot.slot).toBe('DINNER');
  });

  it('defines Hostel Pantry with Maggi, Milk, Biscuits, and Water', () => {
    expect(SEED_PANTRY_GROUP.name).toBe('Hostel Pantry');
    expect(SEED_PANTRY_GROUP.items.map((item) => item.name)).toEqual([
      'Maggi',
      'Milk',
      'Biscuits',
      'Water',
    ]);
  });

  it('hashes demo1234 with bcrypt', async () => {
    const hash = await hashDemoPassword(DEMO_PASSWORD);
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare('demo1234', hash)).toBe(true);
    expect(await bcrypt.compare('wrong', hash)).toBe(false);
  });

  it('uses onConflictDoNothing for all inserts inside a transaction', async () => {
    let insertCount = 0;
    let conflictSkipCount = 0;

    const fakeTx = {
      insert: () => {
        insertCount += 1;
        return {
          values: () => ({
            onConflictDoNothing: async () => {
              conflictSkipCount += 1;
            },
          }),
        };
      },
    };

    const fakeDb = {
      transaction: async (cb: (tx: typeof fakeTx) => Promise<void>) => {
        await cb(fakeTx);
      },
    } as unknown as SeedDatabaseClient;

    const summary = await seedDatabase(fakeDb);
    expect(summary).toEqual({
      users: 45,
      restaurants: 5,
      meals: 25,
      events: 1,
      captainAssignments: 2,
      pantryGroups: 1,
      pantryItems: 4,
    });
    expect(insertCount).toBe(9);
    expect(conflictSkipCount).toBe(9);
  });
});
