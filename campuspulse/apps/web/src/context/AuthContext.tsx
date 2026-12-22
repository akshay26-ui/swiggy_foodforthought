import {
  MeResponseSchema,
  type AuthResponse,
  type PublicUser,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest } from '../lib/api-client';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../lib/auth-storage';
import { queryKeys } from '../lib/query-keys';
import { AuthContext, type AuthContextValue } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [cachedUser, setCachedUser] = useState<PublicUser | null>(null);

  const meQuery = useQuery({
    queryKey: [...queryKeys.me, token],
    queryFn: ({ signal }) =>
      apiRequest('/auth/me', {
        schema: MeResponseSchema,
        token,
        signal,
      }),
    enabled: Boolean(token),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (meQuery.isError && token) {
      clearStoredToken();
    }
  }, [meQuery.isError, token]);

  const setSession = useCallback(
    (session: AuthResponse) => {
      setStoredToken(session.token);
      setToken(session.token);
      setCachedUser(session.user);
      queryClient.setQueryData([...queryKeys.me, session.token], {
        user: session.user,
      });
    },
    [queryClient],
  );

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setCachedUser(null);
    queryClient.clear();
  }, [queryClient]);

  const effectiveToken = meQuery.isError ? null : token;
  const user = meQuery.isError ? null : (meQuery.data?.user ?? cachedUser);
  const isLoading = Boolean(effectiveToken) && meQuery.isLoading && !cachedUser;

  const value = useMemo<AuthContextValue>(
    () => ({
      token: effectiveToken,
      user,
      isLoading,
      isAuthenticated: Boolean(effectiveToken && user),
      setSession,
      logout,
    }),
    [effectiveToken, user, isLoading, setSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
