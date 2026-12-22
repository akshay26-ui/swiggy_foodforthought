import { describe, expect, it } from 'vitest';
import { parseAllowedOrigins, parseEnv } from './env.js';

const VALID_SECRET = 'test-jwt-secret-key-12345';

describe('parseEnv', () => {
  it('accepts a valid postgresql:// DATABASE_URL and JWT_SECRET with defaults', () => {
    const parsed = parseEnv({
      DATABASE_URL:
        'postgresql://campuspulse:campuspulse@localhost:5432/campuspulse',
      JWT_SECRET: VALID_SECRET,
    });

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(4000);
    expect(parsed.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(parsed.DATABASE_URL).toContain('postgresql://');
    expect(parsed.JWT_SECRET).toBe(VALID_SECRET);
  });

  it('accepts a valid postgres:// DATABASE_URL', () => {
    const parsed = parseEnv({
      DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
      JWT_SECRET: VALID_SECRET,
    });

    expect(parsed.DATABASE_URL).toBe('postgres://user:pass@localhost:5432/db');
  });

  it('fails fast when DATABASE_URL is missing', () => {
    expect(() => parseEnv({ JWT_SECRET: VALID_SECRET })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('fails fast when DATABASE_URL is empty', () => {
    expect(() =>
      parseEnv({ DATABASE_URL: '', JWT_SECRET: VALID_SECRET }),
    ).toThrow(/DATABASE_URL/);
  });

  it('fails fast when DATABASE_URL is not a postgres URL', () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: 'mysql://localhost/db',
        JWT_SECRET: VALID_SECRET,
      }),
    ).toThrow(/postgres:\/\//);
  });

  it('fails fast when JWT_SECRET is missing or too short', () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      }),
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      parseEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
        JWT_SECRET: 'short',
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it('parses comma-separated CORS_ORIGIN and optional SOCKET_ORIGIN lists', () => {
    const parsed = parseEnv({
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      JWT_SECRET: VALID_SECRET,
      CORS_ORIGIN: 'https://campuspulse.vercel.app/, http://localhost:5173',
      SOCKET_ORIGIN: 'https://campuspulse.vercel.app',
    });

    expect(parseAllowedOrigins(parsed.CORS_ORIGIN)).toEqual([
      'https://campuspulse.vercel.app',
      'http://localhost:5173',
    ]);
    expect(
      parseAllowedOrigins(parsed.SOCKET_ORIGIN ?? parsed.CORS_ORIGIN),
    ).toEqual(['https://campuspulse.vercel.app']);
  });
});
