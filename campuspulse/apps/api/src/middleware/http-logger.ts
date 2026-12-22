import type { RequestHandler } from 'express';
import { logger, type Logger } from '../utils/logger.js';

export function createHttpLoggerMiddleware(
  log: Logger = logger,
): RequestHandler {
  return (req, res, next) => {
    const startNs = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const fields = {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl || req.url,
        statusCode: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      };

      if (res.statusCode >= 500) {
        log.error(fields, 'request completed with server error');
      } else if (res.statusCode >= 400) {
        log.warn(fields, 'request completed with client error');
      } else {
        log.info(fields, 'request completed');
      }
    });

    next();
  };
}
