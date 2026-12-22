import type { AuthResponse, PublicUser } from '@campuspulse/shared';
import { createContext } from 'react';

export interface AuthContextValue {
  token: string | null;
  user: PublicUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setSession: (session: AuthResponse) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
