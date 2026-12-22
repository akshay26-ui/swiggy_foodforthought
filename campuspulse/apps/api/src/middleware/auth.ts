import type { UserRole } from '@campuspulse/shared';
import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../modules/auth/jwt.js';
import { AppError } from '../utils/errors.js';

export function createRequireAuth(jwtSecret: string): RequestHandler {
  return (req, _res, next) => {
    const header = req.header('authorization');
    if (!header || !header.startsWith('Bearer ')) {
      next(
        new AppError(401, 'UNAUTHORIZED', 'Authentication token is required'),
      );
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(
        new AppError(401, 'UNAUTHORIZED', 'Authentication token is required'),
      );
      return;
    }

    try {
      const payload = verifyAccessToken(token, jwtSecret);
      req.auth = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
      next();
    } catch {
      next(
        new AppError(
          401,
          'INVALID_TOKEN',
          'Invalid or expired authentication token',
        ),
      );
    }
  };
}

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required'));
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'You do not have permission to access this resource',
        ),
      );
      return;
    }

    next();
  };
}
