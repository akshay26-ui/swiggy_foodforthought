import { closeDatabaseConnection, db } from '../client.js';
import { seedDatabase } from './seed.js';

async function runSeed(): Promise<void> {
  const summary = await seedDatabase(db);
  console.log('[db:seed] Seed complete (idempotent):', summary);
}

runSeed()
  .catch((error: unknown) => {
    console.error('[db:seed] Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabaseConnection();
  });
