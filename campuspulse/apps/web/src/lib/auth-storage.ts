import type { UserRole } from '@campuspulse/shared';

const TOKEN_STORAGE_KEY = 'campuspulse.auth.token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions)
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'ORGANISER':
      return '/organiser';
    case 'STUDENT':
      return '/student';
    case 'CAPTAIN':
      return '/captain';
    case 'VENDOR':
      return '/vendor';
    case 'PANTRY_MANAGER':
      return '/pantry';
    case 'ADMIN':
      return '/admin';
  }
}
