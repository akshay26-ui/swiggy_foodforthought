import {
  DbHealthResponseSchema,
  HealthResponseSchema,
} from '@campuspulse/shared';
import type { Express } from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

async function withServer(
  app: Express,
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = app.listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected TCP server address');
    }
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('API app health routes', () => {
  it('returns a valid /health response', async () => {
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => undefined,
    });

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health`);
      expect(response.status).toBe(200);

      const json: unknown = await response.json();
      const parsed = HealthResponseSchema.parse(json);
      expect(parsed.status).toBe('ok');
      expect(parsed.service).toBe('campuspulse-api');
    });
  });

  it('returns 200 on /health/db when SELECT 1 succeeds', async () => {
    let called = false;
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => {
        called = true;
      },
    });

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health/db`);
      expect(response.status).toBe(200);
      expect(called).toBe(true);

      const json: unknown = await response.json();
      const parsed = DbHealthResponseSchema.parse(json);
      expect(parsed.status).toBe('ok');
      expect(parsed.database).toBe('connected');
    });
  });

  it('returns 503 on /health/db when database check fails', async () => {
    const app = createApp({
      corsOrigin: 'http://localhost:5173',
      checkDb: async () => {
        throw new Error('Connection refused');
      },
    });

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/health/db`);
      expect(response.status).toBe(503);

      const json: unknown = await response.json();
      const parsed = DbHealthResponseSchema.parse(json);
      expect(parsed.status).toBe('error');
      expect(parsed.database).toBe('disconnected');
      expect(parsed.error).toBe('Database health check failed');
    });
  });
});
