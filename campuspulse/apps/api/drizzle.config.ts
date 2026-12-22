import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';
import { z } from 'zod';

const databaseUrl = z
  .string({ message: 'DATABASE_URL is required for Drizzle Kit' })
  .min(1, 'DATABASE_URL is required for Drizzle Kit')
  .refine(
    (value) =>
      value.startsWith('postgres://') || value.startsWith('postgresql://'),
    'DATABASE_URL must start with postgres:// or postgresql://',
  )
  .parse(process.env.DATABASE_URL);

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dbCredentials: {
    url: databaseUrl,
  },
  strict: true,
  verbose: true,
});
