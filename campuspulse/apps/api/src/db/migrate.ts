import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeDatabaseConnection, db } from './client.js';

async function runMigrations(): Promise<void> {
  const migrationsFolder = path.resolve(process.cwd(), 'src/db/migrations');
  console.log(`[db:migrate] Running migrations from ${migrationsFolder}`);
  await migrate(db, { migrationsFolder });
  console.log('[db:migrate] Migrations complete');
}

runMigrations()
  .catch((error: unknown) => {
    console.error('[db:migrate] Migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabaseConnection();
  });
