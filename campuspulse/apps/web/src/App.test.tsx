import { LoginRequestSchema, RegisterRequestSchema } from '@campuspulse/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ApiClientError, apiRequest } from './lib/api-client';
import { getHomeRouteForRole } from './lib/auth-storage';
import { DEMO_ACCOUNTS } from './lib/demo-accounts';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('web client helpers', () => {
  it('maps every role to its home route', () => {
    expect(getHomeRouteForRole('ORGANISER')).toBe('/organiser');
    expect(getHomeRouteForRole('STUDENT')).toBe('/student');
    expect(getHomeRouteForRole('CAPTAIN')).toBe('/captain');
    expect(getHomeRouteForRole('VENDOR')).toBe('/vendor');
    expect(getHomeRouteForRole('PANTRY_MANAGER')).toBe('/pantry');
    expect(getHomeRouteForRole('ADMIN')).toBe('/admin');
  });

  it('attaches Authorization Bearer JWT header and validates JSON responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiRequest('/health', {
      schema: z.object({ ok: z.boolean() }),
      token: 'jwt-test-token',
    });

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer jwt-test-token',
    );
  });

  it('parses standardized backend error envelopes into ApiClientError', async () => {
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 'FORBIDDEN',
              message: 'You do not have permission',
            },
          }),
          { status: 403, headers: { 'content-type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/events', {
        schema: z.object({}),
        token: 'student-jwt',
      }),
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission',
    });

    try {
      await apiRequest('/events', {
        schema: z.object({}),
        token: 'student-jwt',
      });
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(ApiClientError);
    }
  });

  it('keeps demo accounts valid against shared LoginRequestSchema', () => {
    expect(DEMO_ACCOUNTS.map((a) => a.role)).toEqual([
      'ORGANISER',
      'STUDENT',
      'CAPTAIN',
      'PANTRY_MANAGER',
      'ADMIN',
    ]);
    for (const account of DEMO_ACCOUNTS) {
      expect(
        LoginRequestSchema.safeParse({
          email: account.email,
          password: account.password,
        }).success,
      ).toBe(true);
    }
    expect(
      RegisterRequestSchema.safeParse({
        name: 'Priya Nair',
        email: 'priya@campus.edu',
        password: 'password123',
        campus: null,
      }).success,
    ).toBe(true);
  });
});
