import type { ApiError } from '@campuspulse/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { logger, type Logger } from '../utils/logger.js';

function isMalformedJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    'status' in error &&
    error.status === 400 &&
    'body' in error
  );
}

export const notFoundHandler: RequestHandler = (req, res) => {
  const payload: ApiError = {
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl || req.url} not found`,
    },
  };
  res.status(404).json(payload);
};

export function createErrorHandler(log: Logger = logger): ErrorRequestHandler {
  return (err: unknown, req, res, _next) => {
    let statusCode = 500;
    let payload: ApiError;

    if (err instanceof AppError) {
      statusCode = err.statusCode;
      payload = {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      };
    } else if (err instanceof ZodError) {
      statusCode = 400;
      payload = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: err.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
            code: issue.code,
          })),
        },
      };
    } else if (isMalformedJsonError(err)) {
      statusCode = 400;
      payload = {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body contains malformed JSON',
        },
      };
    } else {
      payload = {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred',
        },
      };
    }

    log.error(
      {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl || req.url,
        statusCode,
        code: payload.error.code,
        err,
      },
      'request error',
    );

    res.status(statusCode).json(payload);
  };
}

export const errorHandler = createErrorHandler();
