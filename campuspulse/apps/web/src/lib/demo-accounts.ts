import type { UserRole } from '@campuspulse/shared';

export interface DemoAccount {
  role: UserRole;
  label: string;
  email: string;
  password: string;
}

/**
 * Matches the seeded demo users in apps/api/src/db/seed/data.ts.
 * No VENDOR account is seeded in the initial seed script.
 */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: 'ORGANISER',
    label: 'Organiser (Aarav Mehta)',
    email: 'organiser@campuspulse.demo',
    password: 'demo1234',
  },
  {
    role: 'STUDENT',
    label: 'Student (Rohan Sharma)',
    email: 'student01@campuspulse.demo',
    password: 'demo1234',
  },
  {
    role: 'CAPTAIN',
    label: 'Campus Captain (Kabir Nair)',
    email: 'captain1@campuspulse.demo',
    password: 'demo1234',
  },
  {
    role: 'PANTRY_MANAGER',
    label: 'Pantry Manager (Maya Rao)',
    email: 'pantry@campuspulse.demo',
    password: 'demo1234',
  },
  {
    role: 'ADMIN',
    label: 'Admin',
    email: 'admin@campuspulse.demo',
    password: 'demo1234',
  },
];
