import type { UserRole } from '@campuspulse/shared';
import { describe, expect, it } from 'vitest';
import {
  getNavItemsForRole,
  getRoleDisplayLabel,
  getUserInitials,
  MAX_MOBILE_NAV_ITEMS,
} from './nav-config';

const ALL_ROLES: UserRole[] = [
  'ORGANISER',
  'STUDENT',
  'CAPTAIN',
  'VENDOR',
  'PANTRY_MANAGER',
  'ADMIN',
];

describe('role-specific navigation config', () => {
  it('returns no items for unauthenticated users', () => {
    expect(getNavItemsForRole(undefined)).toEqual([]);
  });

  it('caps every role at 4 items for the mobile bottom nav', () => {
    for (const role of ALL_ROLES) {
      expect(getNavItemsForRole(role).length).toBeLessThanOrEqual(
        MAX_MOBILE_NAV_ITEMS,
      );
    }
  });

  it('only shows links each role is allowed to access in App.tsx', () => {
    expect(getNavItemsForRole('ORGANISER').map((i) => i.to)).toEqual([
      '/organiser',
      '/organiser/events/new',
      '/rescue-rack',
      '/pantry',
    ]);
    expect(getNavItemsForRole('STUDENT').map((i) => i.to)).toEqual([
      '/student',
      '/rescue-rack',
    ]);
    expect(getNavItemsForRole('CAPTAIN').map((i) => i.to)).toEqual([
      '/captain',
      '/captain/scan',
      '/rescue-rack',
    ]);
    expect(getNavItemsForRole('VENDOR').map((i) => i.to)).toEqual(['/vendor']);
    expect(getNavItemsForRole('PANTRY_MANAGER').map((i) => i.to)).toEqual([
      '/pantry',
    ]);
    expect(getNavItemsForRole('ADMIN').map((i) => i.to)).toEqual([
      '/admin',
      '/rescue-rack',
      '/pantry',
    ]);
  });

  it('matches active routes precisely without false positives', () => {
    const organiserItems = getNavItemsForRole('ORGANISER');
    const orgEvents = organiserItems.find((i) => i.id === 'organiser-events')!;
    const orgNew = organiserItems.find((i) => i.id === 'organiser-new')!;

    expect(orgEvents.isActive('/organiser')).toBe(true);
    expect(orgEvents.isActive('/organiser/events/abc-123')).toBe(true);
    expect(orgEvents.isActive('/organiser/events/abc-123/analytics')).toBe(
      true,
    );
    expect(orgEvents.isActive('/organiser/events/new')).toBe(false);
    expect(orgNew.isActive('/organiser/events/new')).toBe(true);
    expect(orgNew.isActive('/organiser/events/abc-123')).toBe(false);

    const captainItems = getNavItemsForRole('CAPTAIN');
    const capManifest = captainItems.find((i) => i.id === 'captain-manifest')!;
    const capScan = captainItems.find((i) => i.id === 'captain-scan')!;

    expect(capManifest.isActive('/captain')).toBe(true);
    expect(capManifest.isActive('/captain/scan')).toBe(false);
    expect(capScan.isActive('/captain/scan')).toBe(true);

    const studentItems = getNavItemsForRole('STUDENT');
    const stuEvents = studentItems.find((i) => i.id === 'student-events')!;
    expect(stuEvents.isActive('/student')).toBe(true);
    expect(stuEvents.isActive('/student/events/share-token-xyz')).toBe(true);
  });

  it('formats role labels and user initials', () => {
    expect(getRoleDisplayLabel('PANTRY_MANAGER')).toBe('Pantry Manager');
    expect(getUserInitials('Priya Nair')).toBe('PN');
    expect(getUserInitials('Admin')).toBe('AD');
    expect(getUserInitials('')).toBe('?');
  });
});
