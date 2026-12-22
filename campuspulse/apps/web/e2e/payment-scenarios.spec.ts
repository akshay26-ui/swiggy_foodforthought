import { expect, test } from '@playwright/test';
import {
  createPublishedLockingEvent,
  DEMO_USERS,
  getEventViaApi,
  getMyParticipantViaApi,
  loginInUi,
  loginViaApi,
} from './helpers/api';

test.describe('Simulated payment scenarios', () => {
  test('FAIL payment does not lock the participant or increment the locked counter', async ({
    browser,
    request,
  }) => {
    const eventName = `E2E Fail Payment ${Date.now()}`;
    const { eventId, shareToken } = await (async () => {
      const orgContext = await browser.newContext();
      const orgPage = await orgContext.newPage();
      try {
        return await createPublishedLockingEvent(orgPage, {
          name: eventName,
          targetParticipants: 5,
          minThreshold: 5,
          budgetPerPerson: 180,
        });
      } finally {
        await orgContext.close();
      }
    })();

    const studentEmail = DEMO_USERS.students[5]!;
    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();

    try {
      await loginInUi(studentPage, studentEmail);
      await studentPage.goto(`/student/events/${shareToken}`);
      await studentPage
        .getByRole('button', { name: 'Select meal' })
        .first()
        .click();
      await studentPage
        .getByRole('button', { name: 'Confirm and pay' })
        .click();

      await studentPage.getByRole('button', { name: /Failure/i }).click();
      await studentPage.getByRole('button', { name: /^Pay ₹/i }).click();

      await expect(
        studentPage.getByText('Payment failed — nothing was charged'),
      ).toBeVisible({ timeout: 15_000 });

      const studentToken = await loginViaApi(request, studentEmail);
      const myParticipant = await getMyParticipantViaApi(
        request,
        studentToken,
        eventId,
      );
      expect(myParticipant.participant?.status).toBe('SELECTED');

      const event = await getEventViaApi(request, studentToken, eventId);
      expect(event.lockedCount).toBe(0);
    } finally {
      await studentContext.close();
    }
  });

  test('TIMEOUT leaves payment PENDING and reconciles to LOCKED later', async ({
    browser,
    request,
  }) => {
    const eventName = `E2E Timeout Payment ${Date.now()}`;
    const { eventId, shareToken } = await (async () => {
      const orgContext = await browser.newContext();
      const orgPage = await orgContext.newPage();
      try {
        return await createPublishedLockingEvent(orgPage, {
          name: eventName,
          targetParticipants: 5,
          minThreshold: 5,
          budgetPerPerson: 180,
        });
      } finally {
        await orgContext.close();
      }
    })();

    const studentEmail = DEMO_USERS.students[6]!;
    const studentContext = await browser.newContext();
    const studentPage = await studentContext.newPage();

    try {
      await loginInUi(studentPage, studentEmail);
      await studentPage.goto(`/student/events/${shareToken}`);
      await studentPage
        .getByRole('button', { name: 'Select meal' })
        .first()
        .click();
      await studentPage
        .getByRole('button', { name: 'Confirm and pay' })
        .click();

      await studentPage.getByRole('button', { name: /Timeout/i }).click();
      await studentPage.getByRole('button', { name: /^Pay ₹/i }).click();

      await expect(
        studentPage.getByText('TIMEOUT — still pending reconciliation'),
      ).toBeVisible({ timeout: 15_000 });

      // While pending, participant MUST NOT be locked yet
      const studentToken = await loginViaApi(request, studentEmail);
      const pendingParticipant = await getMyParticipantViaApi(
        request,
        studentToken,
        eventId,
      );
      expect(pendingParticipant.participant?.status).toBe('SELECTED');

      const beforeEvent = await getEventViaApi(request, studentToken, eventId);
      expect(beforeEvent.lockedCount).toBe(0);

      // Reconcile the pending payment via simulated webhook callback
      await studentPage
        .getByRole('button', { name: 'Reconcile as Success (Demo)' })
        .click();
      await expect(studentPage.getByText('Meal locked').first()).toBeVisible({
        timeout: 15_000,
      });

      const reconciledParticipant = await getMyParticipantViaApi(
        request,
        studentToken,
        eventId,
      );
      expect(reconciledParticipant.participant?.status).toBe('LOCKED');

      const afterEvent = await getEventViaApi(request, studentToken, eventId);
      expect(afterEvent.lockedCount).toBe(1);
    } finally {
      await studentContext.close();
    }
  });
});
