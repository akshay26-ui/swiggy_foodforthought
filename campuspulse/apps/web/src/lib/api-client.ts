import { ApiErrorSchema } from '@campuspulse/shared';
import type { ZodType } from 'zod';
import { getStoredToken } from './auth-storage';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  schema?: ZodType<T>;
  token?: string | null;
  signal?: AbortSignal;
}

const DEFAULT_API_BASE_URL = 'http://localhost:4000';

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE_URL;
}

export function getSocketBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SOCKET_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return getApiBaseUrl();
}

export async function apiRequest<T = void>(
  path: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const token = options.token !== undefined ? options.token : getStoredToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${baseUrl}${normalizedPath}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const rawText = await response.text();
  let jsonBody: unknown = null;
  if (rawText.length > 0) {
    try {
      jsonBody = JSON.parse(rawText);
    } catch {
      jsonBody = null;
    }
  }

  if (!response.ok) {
    const parsedError = ApiErrorSchema.safeParse(jsonBody);
    if (parsedError.success) {
      throw new ApiClientError(
        response.status,
        parsedError.data.error.code,
        parsedError.data.error.message,
        parsedError.data.error.details,
      );
    }
    throw new ApiClientError(
      response.status,
      'HTTP_ERROR',
      `Request failed with status ${response.status}`,
    );
  }

  if (!options.schema) {
    return jsonBody as T;
  }

  return options.schema.parse(jsonBody);
}

export async function downloadAuthenticatedCsv(
  path: string,
  fallbackFilename: string,
): Promise<string> {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const token = getStoredToken();

  const response = await fetch(`${baseUrl}${normalizedPath}`, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: 'no-store',
  });

  if (!response.ok) {
    const text = await response.text();
    let msg = `CSV export failed with status ${response.status}`;
    try {
      const parsed = ApiErrorSchema.safeParse(JSON.parse(text));
      if (parsed.success) msg = parsed.data.error.message;
    } catch {
      // Keep default error message
    }
    throw new ApiClientError(response.status, 'EXPORT_FAILED', msg);
  }

  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] ?? fallbackFilename;
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message.trim().length > 0) {
    if (/failed to fetch|networkerror|load failed/i.test(error.message)) {
      return `Cannot reach the API server (${getApiBaseUrl()}) — start PostgreSQL & Express in prototype/campuspulse to continue.`;
    }
    return error.message;
  }
  return fallback;
}
