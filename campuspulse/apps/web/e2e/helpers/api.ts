import {
  AuthResponseSchema,
  EventDetailResponseSchema,
  MyParticipantResponseSchema,
  MyPassResponseSchema,
  type EventDetailResponse,
  type MyParticipantResponse,
  type MyPassResponse,
} from '@campuspulse/shared';
import type { APIRequestContext, Page } from '@playwright/test';

export const API_BASE_URL = process.env.E2E_API_URL ?? 'http://localhost:4000';
export const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'demo1234';

export const DEMO_USERS = {
  organiser: 'organiser@campuspulse.demo',
  captain: 'captain1@campuspulse.demo',
  students: [
    'student01@campuspulse.demo',
    'student02@campuspulse.demo',
    'student03@campuspulse.demo',
    'student04@campuspulse.demo',
    'student05@campuspulse.demo',
    'student06@campuspulse.demo',
    'student07@campuspulse.demo',
  ],
} as const;

export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export async function loginViaApi(
  request: APIRequestContext,
  email: string,
  password: string = DEMO_PASSWORD,
): Promise<string> {
  const response = await request.post(`${API_BASE_URL}/auth/login`, {
    data: { email, password },
  });
  if (!response.ok()) {
    throw new Error(
      `API login failed for ${email}: ${response.status()} ${await response.text()}`,
    );
  }
  const parsed = AuthResponseSchema.parse(await response.json());
  return parsed.token;
}

export async function getEventViaApi(
  request: APIRequestContext,
  token: string,
  eventId: string,
): Promise<EventDetailResponse> {
  const response = await request.get(`${API_BASE_URL}/events/${eventId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok()) {
    throw new Error(
      `GET /events/${eventId} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return EventDetailResponseSchema.parse(await response.json());
}

export async function getMyParticipantViaApi(
  request: APIRequestContext,
  token: string,
  eventId: string,
): Promise<MyParticipantResponse> {
  const response = await request.get(
    `${API_BASE_URL}/events/${eventId}/my-participant`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok()) {
    throw new Error(
      `GET /events/${eventId}/my-participant failed: ${response.status()} ${await response.text()}`,
    );
  }
  return MyParticipantResponseSchema.parse(await response.json());
}

export async function getMyPassViaApi(
  request: APIRequestContext,
  token: string,
  eventId: string,
): Promise<MyPassResponse> {
  const response = await request.get(
    `${API_BASE_URL}/passes/me?eventId=${encodeURIComponent(eventId)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok()) {
    throw new Error(
      `GET /passes/me?eventId=${eventId} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return MyPassResponseSchema.parse(await response.json());
}

export async function triggerOrderViaApi(
  request: APIRequestContext,
  token: string,
  eventId: string,
): Promise<{ status: number; body: unknown }> {
  const response = await request.post(
    `${API_BASE_URL}/events/${eventId}/trigger-order`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return {
    status: response.status(),
    body: await response.json(),
  };
}

export async function loginInUi(
  page: Page,
  email: string,
  password: string = DEMO_PASSWORD,
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

export interface CreatedLockedEvent {
  eventId: string;
  eventName: string;
  shareUrl: string;
  shareToken: string;
}

/**
 * Runs the organiser UI flow:
 * login → create event → publish (DRAFT → OPEN) → negotiate (OPEN → NEGOTIATING)
 * → approve Restaurant A quote & menu (NEGOTIATING → LOCKING).
 */
export async function createPublishedLockingEvent(
  page: Page,
  options: {
    name: string;
    targetParticipants: number;
    minThreshold: number;
    budgetPerPerson: number;
  },
): Promise<CreatedLockedEvent> {
  const eventDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const deadline = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000);

  await loginInUi(page, DEMO_USERS.organiser);
  await page.goto('/organiser/events/new');

  await page.getByLabel('Event Name').fill(options.name);
  await page.getByLabel('Event Date').fill(toDatetimeLocalValue(eventDate));
  await page.getByLabel('Venue').fill('Main Auditorium');
  await page
    .getByLabel('Selection Deadline')
    .fill(toDatetimeLocalValue(deadline));
  await page
    .getByLabel('Expected Participants')
    .fill(String(options.targetParticipants));
  await page
    .getByLabel('Target Participants')
    .fill(String(options.targetParticipants));
  await page.getByLabel('Minimum Threshold').fill(String(options.minThreshold));
  await page
    .getByLabel('Per-Person Budget (₹)')
    .fill(String(options.budgetPerPerson));

  await page.getByRole('button', { name: 'Create event' }).click();
  await page.waitForURL(/\/organiser\/events\/[0-9a-f-]+$/);

  const eventId = page.url().split('/').pop() ?? '';
  if (!eventId) {
    throw new Error(`Could not extract event ID from URL: ${page.url()}`);
  }

  // Note: In CampusPulse's state machine, publish (DRAFT -> OPEN) generates
  // the share token before PulseAI negotiation (OPEN -> NEGOTIATING).
  await page.getByRole('button', { name: 'Publish event' }).click();
  const shareInput = page.getByLabel('Student share URL');
  await shareInput.waitFor({ state: 'visible' });
  const shareUrl = await shareInput.inputValue();
  const shareToken = shareUrl.split('/student/events/')[1] ?? '';
  if (!shareToken) {
    throw new Error(`Could not extract share token from URL: ${shareUrl}`);
  }

  // Switch to Deal Desk, run PulseAI negotiation, and approve a quote
  await page.getByRole('tab', { name: 'Deal Desk' }).click();
  await page.getByRole('button', { name: /Run PulseAI negotiation/i }).click();

  await page
    .getByRole('button', { name: 'Select this quote' })
    .first()
    .waitFor({ state: 'visible', timeout: 20_000 });
  await page.getByRole('button', { name: 'Select this quote' }).first().click();

  const approveButton = page.getByRole('button', { name: /Approve deal/i });
  await approveButton.waitFor({ state: 'visible' });

  // Wait for meal checkboxes to load and select the first available meal if none checked
  const mealCheckboxes = page.getByRole('checkbox');
  await mealCheckboxes.first().waitFor({ state: 'visible' });
  if (await approveButton.isDisabled()) {
    await mealCheckboxes.first().click();
  }
  await approveButton.click();
  await page.getByText('Approved Menu').waitFor({ state: 'visible' });

  return { eventId, eventName: options.name, shareUrl, shareToken };
}
