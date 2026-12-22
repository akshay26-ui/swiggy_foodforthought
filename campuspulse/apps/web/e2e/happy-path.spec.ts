import { AutoOrderTriggerResponseSchema } from '@campuspulse/shared';
import { expect, test } from '@playwright/test';
import {
  createPublishedLockingEvent,
  DEMO_USERS,
  getEventViaApi,
  getMyPassViaApi,
  loginInUi,
  loginViaApi,
  triggerOrderViaApi,
} from './helpers/api';

test.describe('CampusPulse end-to-end happy path', () => {
  test('organiser creates/publishes/negotiates/approves, 5 students lock, batch orders once, captain receives & scans QR (duplicate rejected)', async ({
    browser,
    request,
  }) => {
    const eventName = `E2E Happy Path ${Date.now()}`;

    // 1. Organiser logs in, creates event (target 5, min 5, budget ₹180 so
    //    Restaurant A's 1–49 tier of ₹160 stays within budget), publishes
    //    (DRAFT -> OPEN), negotiates (OPEN -> NEGOTIATING), approves quote
    //    (NEGOTIATING -> LOCKING).
    const { eventId, shareToken } = await (async () => {
      const organiserContext = await browser.newContext();
      const organiserPage = await organiserContext.newPage();
      try {
        return await createPublishedLockingEvent(organiserPage, {
          name: eventName,
          targetParticipants: 5,
          minThreshold: 5,
          budgetPerPerson: 180,
        });
      } finally {
        await organiserContext.close();
      }
    })();

    // 2. Five students each select a meal and pay using the SUCCESS scenario
    const fiveStudents = DEMO_USERS.students.slice(0, 5);
    for (const studentEmail of fiveStudents) {
      const studentContext = await browser.newContext();
      const studentPage = await studentContext.newPage();
      try {
        await loginInUi(studentPage, studentEmail);
        await studentPage.goto(`/student/events/${shareToken}`);

        await expect(studentPage.getByText(eventName)).toBeVisible();
        await studentPage
          .getByRole('button', { name: 'Select meal' })
          .first()
          .click();
        await studentPage
          .getByRole('button', { name: 'Confirm and pay' })
          .click();

        await expect(
          studentPage.getByText('DEMO PAYMENT — no real money is charged'),
        ).toBeVisible();
        await studentPage.getByRole('button', { name: /^Pay ₹/i }).click();
        await expect(studentPage.getByText('Meal locked').first()).toBeVisible({
          timeout: 15_000,
        });
        await studentPage.getByRole('button', { name: 'Done' }).click();
      } finally {
        await studentContext.close();
      }
    }

    // 3a. Assert batch was created ONCE with simulated: true
    const organiserToken = await loginViaApi(request, DEMO_USERS.organiser);
    await expect
      .poll(
        async () => {
          const event = await getEventViaApi(request, organiserToken, eventId);
          return event.status;
        },
        { timeout: 25_000, intervals: [500, 1000] },
      )
      .toMatch(/^(ORDER_PLACED|IN_TRANSIT)$/);

    const duplicateTrigger = await triggerOrderViaApi(
      request,
      organiserToken,
      eventId,
    );
    expect(duplicateTrigger.status).toBe(200);
    const parsedOrder = AutoOrderTriggerResponseSchema.parse(
      duplicateTrigger.body,
    );
    expect(parsedOrder.simulated).toBe(true);
    expect(parsedOrder.duplicate).toBe(true);
    expect(parsedOrder.triggered).toBe(false);
    expect(parsedOrder.batch?.batchKey).toBe(`${eventId}-BATCH-1`);

    // 3b. Captain logs in, verifies SIMULATED label, waits for IN_TRANSIT,
    //     checks all sealed packs, and marks batch received.
    const captainContext = await browser.newContext();
    const captainPage = await captainContext.newPage();

    try {
      await loginInUi(captainPage, DEMO_USERS.captain);
      await expect(captainPage).toHaveURL(/\/captain/);

      const eventCardButton = captainPage
        .getByText(eventName, { exact: false })
        .first();
      await expect(eventCardButton).toBeVisible();
      await eventCardButton.click();

      // Assert order & batch carry explicit SIMULATED labels
      await expect(
        captainPage.getByText('SIMULATED BATCH', { exact: false }).first(),
      ).toBeVisible();
      await expect(
        captainPage.getByText('SIMULATED_SWIGGY', { exact: false }).first(),
      ).toBeVisible();
      await expect(
        captainPage.getByText(`${eventId}-BATCH-1`, { exact: false }),
      ).toBeVisible();

      // Wait for simulated Swiggy adapter timer (15s default) to advance to IN_TRANSIT
      const confirmAllButton = captainPage.getByRole('button', {
        name: 'Confirm all',
      });
      await expect
        .poll(
          async () => {
            await captainPage.reload();
            await captainPage
              .getByText(eventName, { exact: false })
              .first()
              .click();
            const text = await captainPage.textContent('body');
            return text?.includes('IN_TRANSIT') ?? false;
          },
          { timeout: 35_000, intervals: [2000] },
        )
        .toBe(true);

      await confirmAllButton.click();
      await captainPage
        .getByRole('button', { name: 'Mark batch received' })
        .click();
      await expect(captainPage.getByText('Batch marked RECEIVED')).toBeVisible({
        timeout: 15_000,
      });

      // 3c. Fetch student01's signed QR token and verify single-use scan
      const student1Token = await loginViaApi(request, fiveStudents[0]!);
      const student1Pass = await getMyPassViaApi(
        request,
        student1Token,
        eventId,
      );
      expect(student1Pass.pass.status).toBe('ACTIVE');

      await captainPage.goto('/captain/scan');
      await captainPage
        .locator('select')
        .first()
        .selectOption({ value: eventId });

      const tokenInput = captainPage.getByLabel('QR Token');
      await tokenInput.fill(student1Pass.qrPayload);
      await captainPage
        .getByRole('button', { name: /Verify & Collect/i })
        .click();

      await expect(captainPage.getByText('200 COLLECTED')).toBeVisible({
        timeout: 10_000,
      });

      // 3d. Duplicate scan of the exact same QR must be rejected with ALREADY_USED
      await captainPage.getByRole('button', { name: 'Scan next' }).click();
      await tokenInput.fill(student1Pass.qrPayload);
      await captainPage
        .getByRole('button', { name: /Verify & Collect/i })
        .click();

      await expect(captainPage.getByText('ALREADY_USED')).toBeVisible({
        timeout: 10_000,
      });
      await expect(captainPage.getByText('Scan Rejected')).toBeVisible();
    } finally {
      await captainContext.close();
    }
  });
});
