import path from 'node:path';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeDatabaseConnection, db } from '../client.js';
import { parseEnv } from '../../env.js';
import { seedDatabase } from './seed.js';

async function resetDatabase(): Promise<void> {
  const env = parseEnv(process.env);
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run db:reset in production environment');
  }

  console.log('[db:reset] Dropping and recreating public & drizzle schemas...');
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  await db.execute(sql`DROP SCHEMA public CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);

  const migrationsFolder = path.resolve(process.cwd(), 'src/db/migrations');
  console.log(`[db:reset] Applying migrations from ${migrationsFolder}...`);
  await migrate(db, { migrationsFolder });

  console.log('[db:reset] Running idempotent seed...');
  const summary = await seedDatabase(db);
  console.log('[db:reset] Reset complete:', summary);
}

resetDatabase()
  .catch((error: unknown) => {
    console.error('[db:reset] Reset failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabaseConnection();
  });
