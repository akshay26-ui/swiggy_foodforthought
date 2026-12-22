import type { UserRole } from '@campuspulse/shared';

export type NavIconName =
  | 'events'
  | 'create'
  | 'rescue'
  | 'pantry'
  | 'manifest'
  | 'scan'
  | 'vendor'
  | 'admin';

export interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: NavIconName;
  allowedRoles: readonly UserRole[];
  isActive: (pathname: string) => boolean;
}

export const ALL_NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'organiser-events',
    label: 'Events',
    to: '/organiser',
    icon: 'events',
    allowedRoles: ['ORGANISER'],
    isActive: (pathname) =>
      pathname === '/organiser' ||
      (pathname.startsWith('/organiser/events/') &&
        pathname !== '/organiser/events/new'),
  },
  {
    id: 'organiser-new',
    label: 'New Event',
    to: '/organiser/events/new',
    icon: 'create',
    allowedRoles: ['ORGANISER'],
    isActive: (pathname) => pathname === '/organiser/events/new',
  },
  {
    id: 'student-events',
    label: 'Events',
    to: '/student',
    icon: 'events',
    allowedRoles: ['STUDENT'],
    isActive: (pathname) =>
      pathname === '/student' || pathname.startsWith('/student/events/'),
  },
  {
    id: 'captain-manifest',
    label: 'Manifest',
    to: '/captain',
    icon: 'manifest',
    allowedRoles: ['CAPTAIN'],
    isActive: (pathname) => pathname === '/captain',
  },
  {
    id: 'captain-scan',
    label: 'Scan QR',
    to: '/captain/scan',
    icon: 'scan',
    allowedRoles: ['CAPTAIN'],
    isActive: (pathname) => pathname.startsWith('/captain/scan'),
  },
  {
    id: 'vendor-portal',
    label: 'Vendor',
    to: '/vendor',
    icon: 'vendor',
    allowedRoles: ['VENDOR'],
    isActive: (pathname) => pathname.startsWith('/vendor'),
  },
  {
    id: 'admin-console',
    label: 'Admin',
    to: '/admin',
    icon: 'admin',
    allowedRoles: ['ADMIN'],
    isActive: (pathname) => pathname.startsWith('/admin'),
  },
  {
    id: 'rescue-rack',
    label: 'Rescue Rack',
    to: '/rescue-rack',
    icon: 'rescue',
    allowedRoles: ['STUDENT', 'ORGANISER', 'CAPTAIN', 'ADMIN'],
    isActive: (pathname) => pathname.startsWith('/rescue-rack'),
  },
  {
    id: 'pantry',
    label: 'Pantry',
    to: '/pantry',
    icon: 'pantry',
    allowedRoles: ['PANTRY_MANAGER', 'ORGANISER', 'ADMIN'],
    isActive: (pathname) => pathname.startsWith('/pantry'),
  },
];

export const MAX_MOBILE_NAV_ITEMS = 4;

/**
 * Returns only the navigation items permitted for the given role, capped at 4
 * for mobile bottom navigation consistency.
 */
export function getNavItemsForRole(role: UserRole | undefined): NavItem[] {
  if (!role) return [];
  return ALL_NAV_ITEMS.filter((item) => item.allowedRoles.includes(role)).slice(
    0,
    MAX_MOBILE_NAV_ITEMS,
  );
}

export function getRoleDisplayLabel(role: UserRole): string {
  switch (role) {
    case 'PANTRY_MANAGER':
      return 'Pantry Manager';
    case 'ORGANISER':
      return 'Organiser';
    case 'STUDENT':
      return 'Student';
    case 'CAPTAIN':
      return 'Captain';
    case 'VENDOR':
      return 'Vendor';
    case 'ADMIN':
      return 'Admin';
  }
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}
