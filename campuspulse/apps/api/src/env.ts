import 'dotenv/config';
import { z } from 'zod';

const postgresUrlSchema = z
  .string({ message: 'DATABASE_URL is required' })
  .min(1, 'DATABASE_URL is required')
  .refine(
    (value) =>
      value.startsWith('postgres://') || value.startsWith('postgresql://'),
    'DATABASE_URL must start with postgres:// or postgresql://',
  );

export const EnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  SOCKET_ORIGIN: z.string().optional(),
  DATABASE_URL: postgresUrlSchema,
  JWT_SECRET: z
    .string({ message: 'JWT_SECRET is required' })
    .min(16, 'JWT_SECRET must be at least 16 characters'),
  QR_SECRET: z
    .string()
    .min(16, 'QR_SECRET must be at least 16 characters')
    .optional(),
  OPENAI_API_KEY: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): Env {
  const result = EnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}

/**
 * Parses a comma-separated origin list from env (e.g.
 * "https://app.example.com, https://preview.example.com") into trimmed
 * origin strings for Express CORS and Socket.IO origin validation.
 */
export function parseAllowedOrigins(raw: string): string[] {
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);
}
