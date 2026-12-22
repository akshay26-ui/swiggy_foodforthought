import { ApiErrorSchema } from '@campuspulse/shared';
import express, { type Express } from 'express';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { errorHandler, notFoundHandler } from './error-handler.js';
import { REQUEST_ID_HEADER, requestIdMiddleware } from './request-id.js';
import { validate } from './validate.js';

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

function buildTestApp(): Express {
  const app = express();
  app.use(requestIdMiddleware);
  app.use(express.json());

  app.post(
    '/items/:id',
    validate({
      params: z.object({ id: z.string().uuid() }),
      query: z.object({ dryRun: z.enum(['true', 'false']).optional() }),
      body: z.object({
        name: z.string().min(2),
        count: z.number().int().positive(),
      }),
    }),
    (req, res) => {
      res.status(200).json({
        requestId: req.requestId,
        body: req.body,
        validated: res.locals.validated,
      });
    },
  );

  app.post(
    '/body-only',
    validate(z.object({ title: z.string().min(1) })),
    (req, res) => {
      res.status(200).json({ body: req.body });
    },
  );

  app.get('/app-error', (_req, _res, next) => {
    next(
      new AppError(
        409,
        'INVALID_TRANSITION',
        'Cannot jump from DRAFT to PAID',
        {
          from: 'DRAFT',
          to: 'PAID',
        },
      ),
    );
  });

  app.get('/unexpected-error', () => {
    throw new Error('secret database password leaked');
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

describe('API middleware', () => {
  it('generates and echoes X-Request-Id header, preserving valid incoming IDs', async () => {
    const app = buildTestApp();
    await withServer(app, async (baseUrl) => {
      const res1 = await fetch(`${baseUrl}/missing-route`);
      const generatedId = res1.headers.get(REQUEST_ID_HEADER);
      expect(generatedId).toMatch(/^[0-9a-f-]{36}$/i);

      const res2 = await fetch(`${baseUrl}/missing-route`, {
        headers: { [REQUEST_ID_HEADER]: 'client-trace-abc_123' },
      });
      expect(res2.headers.get(REQUEST_ID_HEADER)).toBe('client-trace-abc_123');

      const res3 = await fetch(`${baseUrl}/missing-route`, {
        headers: { [REQUEST_ID_HEADER]: 'invalid header with spaces!' },
      });
      expect(res3.headers.get(REQUEST_ID_HEADER)).not.toBe(
        'invalid header with spaces!',
      );
    });
  });

  it('validates params, query, and body successfully via validate()', async () => {
    const app = buildTestApp();
    const id = '11111111-1111-4111-8111-111111111111';

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/items/${id}?dryRun=true`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'Paneer Thali', count: 10 }),
      });

      expect(res.status).toBe(200);
      const json: unknown = await res.json();
      expect(json).toMatchObject({
        body: { name: 'Paneer Thali', count: 10 },
        validated: {
          params: { id },
          query: { dryRun: 'true' },
          body: { name: 'Paneer Thali', count: 10 },
        },
      });
    });
  });

  it('accepts a standalone Zod schema for body validation', async () => {
    const app = buildTestApp();
    await withServer(app, async (baseUrl) => {
      const ok = await fetch(`${baseUrl}/body-only`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'HackNight 2027' }),
      });
      expect(ok.status).toBe(200);

      const bad = await fetch(`${baseUrl}/body-only`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: '' }),
      });
      expect(bad.status).toBe(400);
      const errorJson = ApiErrorSchema.parse(await bad.json());
      expect(errorJson.error.code).toBe('VALIDATION_ERROR');
      expect(errorJson.error.details).toBeDefined();
    });
  });

  it('maps AppError, malformed JSON, 404, and unknown errors to { error: { code, message, details? } }', async () => {
    const app = buildTestApp();
    await withServer(app, async (baseUrl) => {
      const appErrRes = await fetch(`${baseUrl}/app-error`);
      expect(appErrRes.status).toBe(409);
      const appErr = ApiErrorSchema.parse(await appErrRes.json());
      expect(appErr.error).toEqual({
        code: 'INVALID_TRANSITION',
        message: 'Cannot jump from DRAFT to PAID',
        details: { from: 'DRAFT', to: 'PAID' },
      });

      const malformedRes = await fetch(`${baseUrl}/body-only`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{not-valid-json',
      });
      expect(malformedRes.status).toBe(400);
      const malformedErr = ApiErrorSchema.parse(await malformedRes.json());
      expect(malformedErr.error.code).toBe('INVALID_JSON');

      const notFoundRes = await fetch(`${baseUrl}/nope`);
      expect(notFoundRes.status).toBe(404);
      const notFoundErr = ApiErrorSchema.parse(await notFoundRes.json());
      expect(notFoundErr.error.code).toBe('NOT_FOUND');

      const serverErrRes = await fetch(`${baseUrl}/unexpected-error`);
      expect(serverErrRes.status).toBe(500);
      const serverErr = ApiErrorSchema.parse(await serverErrRes.json());
      expect(serverErr.error.code).toBe('INTERNAL_ERROR');
      expect(serverErr.error.message).not.toContain('secret database password');
    });
  });
});
