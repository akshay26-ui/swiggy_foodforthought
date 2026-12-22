import { randomUUID } from 'node:crypto';
import {
  ApiErrorSchema,
  AuthResponseSchema,
  MeResponseSchema,
} from '@campuspulse/shared';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { createRequireAuth, requireRole } from '../../middleware/auth.js';
import type {
  AuthRepository,
  SafeUserRecord,
  UserRecord,
} from './auth.repository.js';
import { createAuthRouter } from './auth.router.js';
import { createAuthService } from './auth.service.js';
import { verifyAccessToken } from './jwt.js';

const TEST_JWT_SECRET = 'campuspulse-unit-test-secret-12345';

function createInMemoryAuthRepository(initial: UserRecord[] = []): {
  repository: AuthRepository;
  records: Map<string, UserRecord>;
} {
  const records = new Map<string, UserRecord>();
  for (const user of initial) {
    records.set(user.id, user);
  }

  const stripPassword = (record: UserRecord): SafeUserRecord => {
    const { passwordHash: _passwordHash, ...safe } = record;
    return safe;
  };

  return {
    records,
    repository: {
      async findByEmailWithPassword(email: string): Promise<UserRecord | null> {
        for (const user of records.values()) {
          if (user.email === email) return user;
        }
        return null;
      },
      async findPublicById(id: string): Promise<SafeUserRecord | null> {
        const user = records.get(id);
        return user ? stripPassword(user) : null;
      },
      async createStudent(input): Promise<SafeUserRecord> {
        const created: UserRecord = {
          id: randomUUID(),
          name: input.name,
          email: input.email,
          passwordHash: input.passwordHash,
          role: 'STUDENT',
          campus: input.campus,
          createdAt: new Date(),
        };
        records.set(created.id, created);
        return stripPassword(created);
      },
    },
  };
}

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

async function setupAuthApp() {
  const organiserHash = await bcrypt.hash('organiser123', 4);
  const studentHash = await bcrypt.hash('demo1234', 4);

  const organiser: UserRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Aarav Mehta',
    email: 'organiser@campuspulse.demo',
    passwordHash: organiserHash,
    role: 'ORGANISER',
    campus: 'Main Campus',
    createdAt: new Date('2027-01-01T00:00:00.000Z'),
  };

  const student: UserRecord = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Rohan Sharma',
    email: 'student01@campuspulse.demo',
    passwordHash: studentHash,
    role: 'STUDENT',
    campus: 'Main Campus',
    createdAt: new Date('2027-01-01T00:00:00.000Z'),
  };

  const { repository, records } = createInMemoryAuthRepository([
    organiser,
    student,
  ]);
  const authService = createAuthService({
    repository,
    jwtSecret: TEST_JWT_SECRET,
  });
  const authRouter = createAuthRouter({
    authService,
    jwtSecret: TEST_JWT_SECRET,
  });

  const requireAuth = createRequireAuth(TEST_JWT_SECRET);
  authRouter.get(
    '/organiser-only',
    requireAuth,
    requireRole('ORGANISER', 'ADMIN'),
    (req, res) => {
      res.status(200).json({ ok: true, role: req.auth?.role });
    },
  );

  const app = createApp({
    corsOrigin: 'http://localhost:5173',
    checkDb: async () => undefined,
    authRouter,
  });

  return { app, records, student, organiser };
}

describe('auth module', () => {
  it('registers a STUDENT with bcrypt-hashed password and never returns passwordHash', async () => {
    const { app, records } = await setupAuthApp();

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Priya Nair',
          email: 'Priya.Nair@Campus.edu',
          password: 'securePassword99',
          role: 'ADMIN',
        }),
      });

      expect(response.status).toBe(201);
      const rawText = await response.text();
      expect(rawText).not.toContain('passwordHash');
      expect(rawText).not.toContain('password_hash');

      const parsed = AuthResponseSchema.parse(JSON.parse(rawText));
      expect(parsed.expiresIn).toBe('8h');
      expect(parsed.user.role).toBe('STUDENT');
      expect(parsed.user.email).toBe('priya.nair@campus.edu');

      const stored = records.get(parsed.user.id);
      expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
      expect(
        await bcrypt.compare('securePassword99', stored?.passwordHash ?? ''),
      ).toBe(true);

      const dup = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Priya Duplicate',
          email: 'priya.nair@campus.edu',
          password: 'anotherPassword99',
        }),
      });
      expect(dup.status).toBe(409);
      expect(ApiErrorSchema.parse(await dup.json()).error.code).toBe(
        'EMAIL_TAKEN',
      );
    });
  });

  it('logs in successfully, returns an 8h JWT, and omits password_hash', async () => {
    const { app, student } = await setupAuthApp();

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'STUDENT01@campuspulse.demo',
          password: 'demo1234',
        }),
      });

      expect(response.status).toBe(200);
      const rawText = await response.text();
      expect(rawText).not.toContain('passwordHash');
      expect(rawText).not.toContain('password_hash');

      const parsed = AuthResponseSchema.parse(JSON.parse(rawText));
      expect(parsed.expiresIn).toBe('8h');
      expect(parsed.user.id).toBe(student.id);
      expect(parsed.user.role).toBe('STUDENT');

      const claims = verifyAccessToken(parsed.token, TEST_JWT_SECRET);
      expect(claims.sub).toBe(student.id);
      expect(claims.role).toBe('STUDENT');
      expect((claims.exp ?? 0) - (claims.iat ?? 0)).toBe(8 * 60 * 60);

      const meRes = await fetch(`${baseUrl}/auth/me`, {
        headers: { authorization: `Bearer ${parsed.token}` },
      });
      expect(meRes.status).toBe(200);
      const meText = await meRes.text();
      expect(meText).not.toContain('passwordHash');
      expect(meText).not.toContain('password_hash');
      expect(MeResponseSchema.parse(JSON.parse(meText)).user.id).toBe(
        student.id,
      );
    });
  });

  it('rejects wrong password and unknown email with 401 INVALID_CREDENTIALS', async () => {
    const { app } = await setupAuthApp();

    await withServer(app, async (baseUrl) => {
      const wrongPass = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'student01@campuspulse.demo',
          password: 'wrong-password',
        }),
      });
      expect(wrongPass.status).toBe(401);
      expect(ApiErrorSchema.parse(await wrongPass.json()).error.code).toBe(
        'INVALID_CREDENTIALS',
      );

      const unknownUser = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'ghost@campuspulse.demo',
          password: 'demo1234',
        }),
      });
      expect(unknownUser.status).toBe(401);
      expect(ApiErrorSchema.parse(await unknownUser.json()).error.code).toBe(
        'INVALID_CREDENTIALS',
      );
    });
  });

  it('rejects missing or invalid tokens with 401', async () => {
    const { app } = await setupAuthApp();

    await withServer(app, async (baseUrl) => {
      const missingRes = await fetch(`${baseUrl}/auth/me`);
      expect(missingRes.status).toBe(401);
      expect(ApiErrorSchema.parse(await missingRes.json()).error.code).toBe(
        'UNAUTHORIZED',
      );

      const forgedToken = jwt.sign(
        {
          sub: '22222222-2222-4222-8222-222222222222',
          email: 'student01@campuspulse.demo',
          role: 'ADMIN',
        },
        'wrong-secret-key-99999',
        { expiresIn: '8h' },
      );

      const invalidRes = await fetch(`${baseUrl}/auth/me`, {
        headers: { authorization: `Bearer ${forgedToken}` },
      });
      expect(invalidRes.status).toBe(401);
      expect(ApiErrorSchema.parse(await invalidRes.json()).error.code).toBe(
        'INVALID_TOKEN',
      );
    });
  });

  it('forbids unauthorized roles with 403 and allows permitted roles', async () => {
    const { app } = await setupAuthApp();

    await withServer(app, async (baseUrl) => {
      const studentLogin = AuthResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              email: 'student01@campuspulse.demo',
              password: 'demo1234',
            }),
          })
        ).json(),
      );

      const forbiddenRes = await fetch(`${baseUrl}/auth/organiser-only`, {
        headers: { authorization: `Bearer ${studentLogin.token}` },
      });
      expect(forbiddenRes.status).toBe(403);
      expect(ApiErrorSchema.parse(await forbiddenRes.json()).error.code).toBe(
        'FORBIDDEN',
      );

      const organiserLogin = AuthResponseSchema.parse(
        await (
          await fetch(`${baseUrl}/auth/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              email: 'organiser@campuspulse.demo',
              password: 'organiser123',
            }),
          })
        ).json(),
      );

      const allowedRes = await fetch(`${baseUrl}/auth/organiser-only`, {
        headers: { authorization: `Bearer ${organiserLogin.token}` },
      });
      expect(allowedRes.status).toBe(200);
      expect(await allowedRes.json()).toEqual({ ok: true, role: 'ORGANISER' });
    });
  });
});
