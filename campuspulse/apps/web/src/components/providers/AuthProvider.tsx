'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AuthResponseSchema,
  MeResponseSchema,
  type LoginRequest,
  type PublicUser,
  type RegisterRequest,
} from '@campuspulse/shared';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { getStoredToken, setStoredToken } from '@/lib/auth-storage';

interface AuthContextValue {
  user: PublicUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (input: LoginRequest) => Promise<PublicUser>;
  register: (input: RegisterRequest) => Promise<PublicUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const hydrate = async () => {
      const saved = getStoredToken();
      if (!saved) {
        if (active) setIsLoading(false);
        return;
      }

      try {
        const res = await apiRequest('/auth/me', {
          schema: MeResponseSchema,
          token: saved,
          signal: controller.signal,
        });
        if (active) {
          setToken(saved);
          setUser(res.user);
        }
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 404)) {
          setStoredToken(null);
        }
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void hydrate();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const login = useCallback(
    async (input: LoginRequest): Promise<PublicUser> => {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: input,
        schema: AuthResponseSchema,
        token: null,
      });
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: RegisterRequest): Promise<PublicUser> => {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: input,
        schema: AuthResponseSchema,
        token: null,
      });
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(user && token),
      login,
      register,
      logout,
    }),
    [user, token, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
