import type { UserRole } from '@campuspulse/shared';

export interface SeededAccount {
  label: string;
  email: string;
  password: string;
  role: UserRole;
  summary: string;
}

export const DEMO_ACCOUNTS: SeededAccount[] = [
  {
    label: 'Organiser',
    email: 'organiser@campuspulse.demo',
    password: 'demo1234',
    role: 'ORGANISER',
    summary: 'Create, publish, negotiate, approve quotes & view analytics',
  },
  {
    label: 'Student 01',
    email: 'student01@campuspulse.demo',
    password: 'demo1234',
    role: 'STUDENT',
    summary: 'Select meals, prepay & view single-use QR pickup pass',
  },
  {
    label: 'Student 02',
    email: 'student02@campuspulse.demo',
    password: 'demo1234',
    role: 'STUDENT',
    summary: 'Second student account to test concurrent locks',
  },
  {
    label: 'Captain 1',
    email: 'captain1@campuspulse.demo',
    password: 'demo1234',
    role: 'CAPTAIN',
    summary: 'Receive sealed batches, scan QR passes & close shifts',
  },
  {
    label: 'Pantry Manager',
    email: 'pantry@campuspulse.demo',
    password: 'demo1234',
    role: 'PANTRY_MANAGER',
    summary: 'Manage Hostel Pantry CRUD, surplus & Instamart refills',
  },
  {
    label: 'Admin',
    email: 'admin@campuspulse.demo',
    password: 'demo1234',
    role: 'ADMIN',
    summary: 'Fast-forward orders, trigger deadline job & reset demo',
  },
];
