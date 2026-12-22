import {
  AuthResponseSchema,
  LoginRequestSchema,
  MeResponseSchema,
  RegisterRequestSchema,
} from '@campuspulse/shared';
import { Router } from 'express';
import { createRequireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import type { AuthService } from './auth.service.js';

export interface AuthRouterDeps {
  authService: AuthService;
  jwtSecret: string;
}

export function createAuthRouter(deps: AuthRouterDeps): Router {
  const router = Router();
  const requireAuth = createRequireAuth(deps.jwtSecret);

  router.post(
    '/register',
    validate(RegisterRequestSchema),
    async (req, res, next) => {
      try {
        const input = RegisterRequestSchema.parse(req.body);
        const result = await deps.authService.register(input);
        res.status(201).json(AuthResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.post(
    '/login',
    validate(LoginRequestSchema),
    async (req, res, next) => {
      try {
        const input = LoginRequestSchema.parse(req.body);
        const result = await deps.authService.login(input);
        res.status(200).json(AuthResponseSchema.parse(result));
      } catch (error: unknown) {
        next(error);
      }
    },
  );

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      if (!req.auth) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required');
      }
      const result = await deps.authService.getMe(req.auth.id);
      res.status(200).json(MeResponseSchema.parse(result));
    } catch (error: unknown) {
      next(error);
    }
  });

  return router;
}
