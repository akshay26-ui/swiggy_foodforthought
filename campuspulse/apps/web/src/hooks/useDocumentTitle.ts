import { useEffect } from 'react';

const ROUTE_TITLES: ReadonlyArray<{ pattern: RegExp; title: string }> = [
  { pattern: /^\/landing$/, title: 'Welcome | CampusPulse' },
  { pattern: /^\/login$/, title: 'Sign In | CampusPulse' },
  { pattern: /^\/register$/, title: 'Register | CampusPulse' },
  { pattern: /^\/organiser$/, title: 'Organiser Events | CampusPulse' },
  {
    pattern: /^\/organiser\/events\/new$/,
    title: 'Create Event | CampusPulse',
  },
  {
    pattern: /^\/organiser\/events\/[^/]+\/analytics$/,
    title: 'Event Analytics | CampusPulse',
  },
  {
    pattern: /^\/organiser\/events\/[^/]+$/,
    title: 'Event Details | CampusPulse',
  },
  { pattern: /^\/student$/, title: 'Open Events | CampusPulse' },
  {
    pattern: /^\/student\/events\/[^/]+$/,
    title: 'Event Meal Selection | CampusPulse',
  },
  { pattern: /^\/captain$/, title: 'Captain Manifest | CampusPulse' },
  { pattern: /^\/captain\/scan$/, title: 'QR Pickup Scanner | CampusPulse' },
  { pattern: /^\/vendor$/, title: 'Vendor Portal (Simulated) | CampusPulse' },
  { pattern: /^\/admin$/, title: 'Admin Console | CampusPulse' },
  { pattern: /^\/pantry(\/[^/]+)?$/, title: 'Shared Pantry | CampusPulse' },
  { pattern: /^\/rescue-rack$/, title: 'Rescue Rack | CampusPulse' },
  { pattern: /^\/theme-preview$/, title: 'Theme Preview | CampusPulse' },
  { pattern: /^\/dev\/components$/, title: 'UI Components | CampusPulse' },
];

export function resolvePageTitle(pathname: string): string {
  for (const entry of ROUTE_TITLES) {
    if (entry.pattern.test(pathname)) {
      return entry.title;
    }
  }
  return 'CampusPulse — Campus Event Food Platform';
}

export function useDocumentTitle(pathname: string): void {
  useEffect(() => {
    document.title = resolvePageTitle(pathname);
  }, [pathname]);
}
