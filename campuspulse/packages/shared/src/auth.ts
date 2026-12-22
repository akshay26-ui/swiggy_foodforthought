import { z } from 'zod';
import { IsoDateTimeSchema, UuidSchema } from './common.js';
import { UserRoleSchema } from './enums.js';

export const PublicUserSchema = z.object({
  id: UuidSchema,
  name: z.string().min(1),
  email: z.string().email(),
  role: UserRoleSchema,
  campus: z.string().nullable(),
  createdAt: IsoDateTimeSchema,
});

export const RegisterRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  campus: z.string().trim().min(1).max(120).nullable().optional(),
});

export const LoginRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const AuthResponseSchema = z.object({
  token: z.string().min(1),
  expiresIn: z.literal('8h'),
  user: PublicUserSchema,
});

export const MeResponseSchema = z.object({
  user: PublicUserSchema,
});
