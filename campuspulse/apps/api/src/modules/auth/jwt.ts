import { UserRoleSchema } from '@campuspulse/shared';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

export const JWT_EXPIRES_IN = '8h' as const;

export const JwtPayloadSchema = z.object({
  sub: z.string().uuid(),
  email: z.string().email(),
  role: UserRoleSchema,
  iat: z.number().optional(),
  exp: z.number().optional(),
});

export type JwtPayload = z.infer<typeof JwtPayloadSchema>;

export function signAccessToken(
  user: { id: string; email: string; role: z.infer<typeof UserRoleSchema> },
  secret: string,
): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    secret,
    { expiresIn: JWT_EXPIRES_IN },
  );
}

export function verifyAccessToken(token: string, secret: string): JwtPayload {
  const decoded = jwt.verify(token, secret);
  return JwtPayloadSchema.parse(decoded);
}
