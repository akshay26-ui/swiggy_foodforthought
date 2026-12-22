import type { UserRole } from '@campuspulse/shared';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthUser;
    }
  }
}

export {};
