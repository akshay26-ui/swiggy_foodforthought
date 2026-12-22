'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  EventDetailResponseSchema,
  EventListResponseSchema,
  EventMenuResponseSchema,
  MyParticipantResponseSchema,
  MyPassResponseSchema,
  PaymentResponseSchema,
  PublicEventResponseSchema,
  RegisterParticipantResponseSchema,
  SelectMealResponseSchema,
  type DemoPaymentScenario,
  type PaymentResponse,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Users } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLiveProgress } from '@/components/providers/LiveSocketProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { AuthGate } from '@/components/ui/AuthGate';
import { QrCanvas } from '@/components/ui/QrCanvas';
import { TierProgressBar } from '@/components/ui/TierProgressBar';
import { Button, DietaryDot, SimulatedBadge, SkeletonBlock, StatusChip } from '@/components/ui/primitives';
import CountUp from '@/components/vendor/react-bits/CountUp';
import SlideCommit from '@/components/vendor/react-bits/SlideCommit';
import SpotlightCard from '@/components/vendor/react-bits/SpotlightCard';
import TearTicket from '@/components/vendor/react-bits/TearTicket';
import { ApiClientError, apiRequest, getErrorMessage } from '@/lib/api-client';
import { formatEventDate, formatInr, getIdempotencyKey, resolveMealImage } from '@/lib/media';

function OrderPageInner() {
  const searchParams = useSearchParams();
  const shareParam = searchParams.get('share');
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { dark, showToast } = useThemeToast();

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedMealId, setSelectedMealId] = useState<string>('');
  const [scenario, setScenario] = useState<DemoPaymentScenario>('SUCCESS');
  const [lastPayment, setLastPayment] = useState<PaymentResponse | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastIdemKey, setLastIdemKey] = useState<string | null>(null);
  const [commitKey, setCommitKey] = useState(0);
  const [regenerating, setRegenerating] = useState(false);

  const publicEventQuery = useQuery({
    queryKey: ['public-event', shareParam],
    enabled: Boolean(shareParam),
    queryFn: ({ signal }) =>
      apiRequest(`/public/events/${encodeURIComponent(shareParam!)}`, {
        schema: PublicEventResponseSchema,
        token: null,
        signal,
      }),
  });

  const eventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const eventsList = eventsQuery.data?.events ?? [];
  const activeEventId = selectedEventId || publicEventQuery.data?.id || eventsList[0]?.id || '';

  const detailQuery = useQuery({
    queryKey: ['event-detail', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}`, { schema: EventDetailResponseSchema, signal }),
  });

  const menuQuery = useQuery({
    queryKey: ['event-menu', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/menu`, { schema: EventMenuResponseSchema, signal }),
  });

  const myPartQuery = useQuery({
    queryKey: ['my-participant', activeEventId, user?.id],
    enabled: Boolean(isAuthenticated && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/my-participant`, {
        schema: MyParticipantResponseSchema,
        signal,
      }),
  });

  const myPassQuery = useQuery({
    queryKey: ['my-pass', activeEventId, user?.id],
    enabled: Boolean(isAuthenticated && activeEventId),
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await apiRequest(`/passes/me?eventId=${encodeURIComponent(activeEventId)}`, {
          schema: MyPassResponseSchema,
          signal,
        });
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) return null;
        throw err;
      }
    },
  });

  const activeEvent = detailQuery.data ?? null;
  const shareToken = activeEvent?.shareToken ?? publicEventQuery.data?.shareToken ?? shareParam ?? null;
  const { progress, connectionState } = useLiveProgress({
    eventId: activeEventId || null,
    shareToken,
  });

  const menuItems = menuQuery.data?.items ?? [];
  const chosenMeal =
    menuItems.find((m) => m.mealId === selectedMealId) ??
    menuItems.find((m) => m.mealId === myPartQuery.data?.participant?.mealId) ??
    menuItems[0] ??
    null;

  const allowance = activeEvent?.config.budgetPerPerson ?? publicEventQuery.data?.config.budgetPerPerson ?? 150;
  const mealPrice = chosenMeal?.price ?? 0;
  const amountDue = allowance > 0 ? Math.max(0, mealPrice - allowance) : mealPrice;

  const lockedCount = progress?.locked ?? activeEvent?.lockedCount ?? 0;
  const targetCount = progress?.target ?? activeEvent?.config.targetParticipants ?? 150;
  const currentTierPrice = progress?.pricePerMeal ?? 160;
  const nextTierAt = progress?.nextTierAt ?? null;
  const nextTierPrice = progress?.nextTierPrice ?? null;

  const canSelect = Boolean(
    activeEvent && ['OPEN', 'NEGOTIATING', 'LOCKING'].includes(activeEvent.status),
  );
  const myStatus = myPartQuery.data?.participant?.status ?? null;
  const alreadyLocked = myStatus === 'LOCKED' || myStatus === 'COLLECTED';
  const shareUrl =
    typeof window !== 'undefined' && shareToken
      ? `${window.location.origin}/order?share=${encodeURIComponent(shareToken)}`
      : null;

  if (authLoading) return <SkeletonBlock className="h-96" />;

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        {publicEventQuery.data ? (
          <div className="panel flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusChip status={publicEventQuery.data.status} />
                <span className="text-xs text-[#5d6070]">Shared public preview</span>
              </div>
              <h1 className="font-display mt-2 text-3xl font-bold">{publicEventQuery.data.name}</h1>
              <p className="mt-1 text-sm text-[#5d6070]">
                {publicEventQuery.data.venue} · {formatEventDate(publicEventQuery.data.eventDate)} · Budget ₹{publicEventQuery.data.config.budgetPerPerson}
              </p>
            </div>
            {shareUrl ? (
              <QrCanvas
                value={shareUrl}
                size={112}
                alt={`Share link QR code for ${publicEventQuery.data.name}`}
              />
            ) : null}
          </div>
        ) : null}
        <AuthGate
          allowedRoles={['STUDENT', 'ORGANISER']}
          title="Sign in to select a meal and prepay"
          description="Use a real student JWT session to register for the event, pick an approved meal, run simulated payment with idempotency, and receive your signed QR pickup pass."
        />
      </div>
    );
  }

  const runCommitFlow = async () => {
    if (!activeEventId || !chosenMeal) {
      throw new Error('Select an event with an approved menu first.');
    }
    setLastError(null);

    const reg = await apiRequest(`/events/${activeEventId}/register`, {
      method: 'POST',
      body: {},
      schema: RegisterParticipantResponseSchema,
    });

    const selected = await apiRequest(`/participants/${reg.participant.id}/select-meal`, {
      method: 'POST',
      body: { mealId: chosenMeal.mealId, eventId: activeEventId },
      schema: SelectMealResponseSchema,
    });

    const idemKey = getIdempotencyKey('cp-pay');
    setLastIdemKey(idemKey);

    const initiated = await apiRequest('/payments/initiate', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idemKey,
        'X-Demo-Scenario': scenario,
      },
      body: {
        participantId: selected.participant.id,
        amount: selected.amountDue,
      },
      schema: PaymentResponseSchema,
    });

    if (scenario === 'TIMEOUT') {
      setLastPayment(initiated);
      const msg = 'Payment timed out (PENDING) — counter unchanged. Retry safely with idempotency.';
      setLastError(msg);
      showToast('warn', msg);
      throw new Error(msg);
    }

    const callbackOutcome = scenario === 'FAIL' ? 'FAILED' : 'SUCCESS';
    const finalized = await apiRequest('/payments/simulate-callback', {
      method: 'POST',
      body: {
        paymentId: initiated.payment.id,
        outcome: callbackOutcome,
      },
      schema: PaymentResponseSchema,
    });

    setLastPayment(finalized);
    await queryClient.invalidateQueries({ queryKey: ['my-participant', activeEventId] });
    await queryClient.invalidateQueries({ queryKey: ['my-pass', activeEventId] });
    await queryClient.invalidateQueries({ queryKey: ['event-progress', activeEventId] });
    await queryClient.invalidateQueries({ queryKey: ['event-detail', activeEventId] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });

    if (callbackOutcome === 'FAILED') {
      const msg = 'Simulated payment failed — participant stays unlocked and counter is unchanged.';
      setLastError(msg);
      showToast('error', msg);
      throw new Error(msg);
    }

    showToast('success', `${chosenMeal.name} locked! Status: ${finalized.participantStatus ?? 'LOCKED'}.`);
    setTimeout(() => setCommitKey((k) => k + 1), 1200);
  };

  const replayLastPayment = async () => {
    if (!lastIdemKey || !myPartQuery.data?.participant || !chosenMeal) return;
    try {
      const res = await apiRequest('/payments/initiate', {
        method: 'POST',
        headers: {
          'Idempotency-Key': lastIdemKey,
          'X-Demo-Scenario': 'SUCCESS',
        },
        body: {
          participantId: myPartQuery.data.participant.id,
          amount: myPartQuery.data.breakdown?.amountDue ?? amountDue,
        },
        schema: PaymentResponseSchema,
      });
      setLastPayment(res);
      showToast(
        'info',
        res.idempotentReplay
          ? 'Idempotent replay confirmed — no duplicate charge created.'
          : 'Payment initiated.',
      );
    } catch (err) {
      showToast('error', getErrorMessage(err));
    }
  };

  const handleRegeneratePass = async () => {
    if (!activeEventId) return;
    setRegenerating(true);
    try {
      await apiRequest('/passes/regenerate', {
        method: 'POST',
        body: { eventId: activeEventId },
        schema: MyPassResponseSchema,
      });
      await queryClient.invalidateQueries({ queryKey: ['my-pass', activeEventId] });
      showToast('success', 'Old pass revoked and new signed QR pass issued.');
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setRegenerating(false);
    }
  };

  if (eventsQuery.isLoading) return <SkeletonBlock className="h-96" />;

  if (!activeEventId || (!activeEvent && !detailQuery.isLoading)) {
    return (
      <div className="panel space-y-3 p-8">
        <h1 className="font-display text-2xl font-bold">No published events yet</h1>
        <p className="text-sm text-[#5d6070] dark:text-[#9a9da8]">
          {user?.role === 'ORGANISER' || user?.role === 'ADMIN'
            ? 'Publish HackNight 2027 (or create a new event) on Organiser to open meal ordering.'
            : 'Ask the event organiser to publish HackNight 2027 and approve a vendor menu.'}
        </p>
        <Link href="/organiser">
          <Button variant="primary" size="sm">Open Organiser Desk</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {activeEvent ? <StatusChip status={activeEvent.status} /> : null}
            <SimulatedBadge label="Simulated payment (idempotent)" />
            <span className="text-[11px] font-medium text-[#5d6070] dark:text-[#9a9da8]">
              {connectionState === 'connected' ? '● Live Socket.IO' : '○ Polling 10s fallback'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold tracking-[-0.025em] sm:text-4xl">
              {activeEvent?.name ?? 'Loading event…'}
            </h1>
            {eventsList.length > 1 ? (
              <select
                aria-label="Select event"
                value={activeEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setSelectedMealId('');
                  setLastError(null);
                  setLastPayment(null);
                }}
                className="h-9 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs font-medium dark:border-[#343644] dark:bg-[#181920]"
              >
                {eventsList.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.status})
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          {activeEvent ? (
            <p className="mt-1.5 text-sm text-[#5d6070] dark:text-[#9a9da8]">
              {activeEvent.venue} · Allowance {formatInr(allowance)} · Cutoff {formatEventDate(activeEvent.config.selectionDeadline)}
            </p>
          ) : null}
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
                <Users className="h-3.5 w-3.5 text-[#fc8019]" /> Group pool
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <CountUp
                  to={lockedCount}
                  from={0}
                  trigger="load"
                  mode="roll"
                  easing="expo"
                  duration={0.7}
                  className="tabular font-mono text-3xl font-bold"
                />
                <span className="text-sm text-[#5d6070] dark:text-[#9a9da8]">/ {targetCount}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">Current tier</div>
              <div className="tabular font-display text-2xl font-bold text-[#fc8019]">
                {formatInr(currentTierPrice)}
              </div>
            </div>
          </div>
          <TierProgressBar
            className="mt-3"
            value={lockedCount}
            max={targetCount}
            label={
              nextTierAt && nextTierPrice
                ? `${Math.max(0, nextTierAt - lockedCount)} more unlock ${formatInr(nextTierPrice)}/meal`
                : 'Top bulk rate unlocked'
            }
          />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.22fr_0.78fr]">
        <div>
          <h2 className="font-display mb-4 text-lg font-bold">Approved menu</h2>
          {menuQuery.isLoading ? (
            <SkeletonBlock className="h-64" />
          ) : menuItems.length === 0 ? (
            <div className="panel space-y-2 p-8 text-sm text-[#5d6070] dark:text-[#9a9da8]">
              <p className="font-semibold text-[#1e202d] dark:text-white">No approved menu yet</p>
              <p>
                Ask the organiser to run PulseAI negotiation and approve a vendor quote with menu items before selecting meals.
              </p>
              <Link href="/organiser" className="inline-block pt-2 font-semibold text-[#fc8019] hover:underline">
                Go to Organiser Desk →
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {menuItems.map((m) => {
                const selected = m.mealId === chosenMeal?.mealId;
                const due = allowance > 0 ? Math.max(0, m.price - allowance) : m.price;
                return (
                  <SpotlightCard
                    key={m.mealId}
                    theme={dark ? 'dark' : 'light'}
                    spotlightColor="#fc8019"
                    intensity={0.2}
                    borderGlow={0.45}
                    className={`overflow-hidden rounded-[14px] ${selected ? 'ring-2 ring-[#fc8019]' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMealId(m.mealId);
                        setLastError(null);
                      }}
                      className="flex h-full w-full cursor-pointer flex-col text-left"
                    >
                      <div className="overflow-hidden">
                        <img
                          src={resolveMealImage(m.name, m.isVeg)}
                          alt={m.name}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-center justify-between gap-2">
                          <DietaryDot type={m.isVeg ? 'veg' : 'non-veg'} label />
                          <span className="tabular font-display text-sm font-bold">{formatInr(m.price)}</span>
                        </div>
                        <h3 className="font-display mt-2 text-base font-bold text-[#282c3f] dark:text-white">
                          {m.name}
                        </h3>
                        <p className="mt-1 flex-1 text-xs leading-relaxed text-[#5d6070] dark:text-[#9a9da8]">
                          {m.description ?? 'Freshly packed sealed meal.'}
                        </p>
                        <div className="perforated my-3" />
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className={due === 0 ? 'text-[#1b7f4b] dark:text-[#6ee7b7]' : 'text-[#fc8019]'}>
                            {due === 0 ? 'Included · ₹0' : `+${formatInr(due)} upgrade`}
                          </span>
                          <span className="font-normal text-[#5d6070] dark:text-[#9a9da8]">
                            {m.portion ?? 'Standard'}
                          </span>
                        </div>
                      </div>
                    </button>
                  </SpotlightCard>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="panel p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Checkout summary</h2>
              {myStatus ? <StatusChip status={myStatus} /> : null}
            </div>

            {activeEvent && !canSelect ? (
              <p className="mt-3 rounded-[10px] bg-[#fff6e0] p-3 text-xs text-[#7a5200] dark:bg-[#2a2210] dark:text-[#f3c334]">
                Event is currently <strong>{activeEvent.status}</strong> — new meal selections and prepayments are closed.
              </p>
            ) : null}

            {alreadyLocked ? (
              <p className="mt-3 rounded-[10px] bg-[#eaf7f0] p-3 text-xs text-[#14532d] dark:bg-[#0f291c] dark:text-[#86efac]">
                Your meal is already <strong>{myStatus}</strong> for this event. Check your pickup pass below.
              </p>
            ) : null}

            <div className="my-4 space-y-2 border-y border-[#eaeae7] py-3.5 text-sm dark:border-[#2a2c38]">
              <div className="flex justify-between">
                <span className="text-[#5d6070] dark:text-[#9a9da8]">Signed in as</span>
                <span className="font-medium">{user?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5d6070] dark:text-[#9a9da8]">Meal</span>
                <span className="font-medium">{chosenMeal?.name ?? '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5d6070] dark:text-[#9a9da8]">Price</span>
                <span className="tabular font-medium">{formatInr(mealPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5d6070] dark:text-[#9a9da8]">Allowance</span>
                <span className="tabular text-[#1b7f4b] dark:text-[#6ee7b7]">− {formatInr(allowance)}</span>
              </div>
              <div className="flex justify-between pt-1 font-bold">
                <span>Amount due</span>
                <span className="tabular text-[#fc8019]">{formatInr(amountDue)}</span>
              </div>
            </div>

            <div className="mb-4 space-y-1.5">
              <div className="text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
                Payment scenario header (<code className="font-mono">X-Demo-Scenario</code>)
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['SUCCESS', 'FAIL', 'TIMEOUT'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setScenario(s);
                      setLastError(null);
                      setCommitKey((k) => k + 1);
                    }}
                    className={`h-8 cursor-pointer rounded-[8px] border text-xs font-semibold transition-colors ${
                      scenario === s
                        ? s === 'SUCCESS'
                          ? 'border-[#1b7f4b] bg-[#eaf7f0] text-[#14532d]'
                          : 'border-[#c62828] bg-[#feeeee] text-[#8e1b1b]'
                        : 'border-[#dcdcd8] text-[#5d6070] dark:border-[#343644] dark:text-[#9a9da8]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {lastError ? (
              <div role="alert" className="mb-4 rounded-[10px] bg-[#feeeee] p-3 text-xs font-medium text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]">
                {lastError}
              </div>
            ) : null}

            {lastPayment ? (
              <div className="mb-4 rounded-[10px] bg-[#fafaf8] p-3 font-mono text-[11px] dark:bg-[#23252f]">
                <div>Payment: {lastPayment.payment.status} · {lastPayment.provider}</div>
                <div>Idempotency replay: {String(Boolean(lastPayment.idempotentReplay))}</div>
                {lastIdemKey ? (
                  <button
                    type="button"
                    onClick={() => void replayLastPayment()}
                    className="mt-1.5 cursor-pointer font-sans text-xs font-semibold text-[#fc8019] hover:underline"
                  >
                    Test idempotent replay →
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="flex justify-center">
              <SlideCommit
                key={commitKey}
                label={
                  alreadyLocked
                    ? `Already ${myStatus}`
                    : `Slide to lock (Rs ${amountDue})`
                }
                doneLabel="Meal locked"
                errorLabel="Failed — retry"
                disabled={!canSelect || !chosenMeal || alreadyLocked}
                onConfirm={runCommitFlow}
                trackColor={dark ? '#262833' : '#282c3f'}
                handleColor="#fc8019"
                successColor="#1b7f4b"
                dangerColor="#c62828"
                width={320}
                height={52}
                radius={999}
              />
            </div>

            <p className="mt-3 text-center text-[11px] text-[#5d6070] dark:text-[#9a9da8]">
              Drag right, or press Enter / Space on the slider handle.
            </p>
          </div>

          <div className="panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">Pickup pass</h2>
              {myPassQuery.data ? <StatusChip status={myPassQuery.data.pass.status} /> : null}
            </div>
            {myPassQuery.data ? (
              <div className="flex flex-col items-center">
                <TearTicket
                  orientation="horizontal"
                  width={340}
                  height={164}
                  stubSize={118}
                  radius={12}
                  holes={8}
                  torn={myPassQuery.data.pass.status === 'USED'}
                  background={dark ? '#1b1b1f' : '#ffffff'}
                  stubBackground={dark ? '#261a10' : '#fff5eb'}
                  color={dark ? '#ededf0' : '#282c3f'}
                  border
                  borderColor={dark ? '#343644' : '#e3e3de'}
                  stub={
                    <div className="flex h-full flex-col items-center justify-center p-2">
                      <QrCanvas
                        value={myPassQuery.data.qrPayload}
                        src={myPassQuery.data.qrDataUrl}
                        size={92}
                        alt={`Pickup QR code for ${myPassQuery.data.mealName ?? 'meal pass'}`}
                      />
                    </div>
                  }
                >
                  <div className="flex h-full flex-col justify-between p-4 text-left">
                    <div>
                      <div className="text-[11px] font-semibold text-[#fc8019]">
                        {myPassQuery.data.eventName ?? activeEvent?.name}
                      </div>
                      <div className="mt-1 text-base font-bold leading-snug">
                        {myPassQuery.data.mealName ?? 'Meal Pass'}
                      </div>
                      <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">{user?.name}</div>
                    </div>
                    <div className="font-mono text-[10px] text-[#5d6070] dark:text-[#9a9da8]">
                      {myPassQuery.data.qrPayload.slice(0, 18)}…
                    </div>
                  </div>
                </TearTicket>
                <div className="mt-4 flex w-full flex-col items-center rounded-[12px] border border-[#eaeae7] bg-[#fafaf8] p-4 dark:border-[#2a2c38] dark:bg-[#23252f]">
                  <div className="mb-2 text-[11px] font-semibold text-[#5d6070] dark:text-[#9a9da8]">
                    Scan at pickup counter
                  </div>
                  <QrCanvas
                    value={myPassQuery.data.qrPayload}
                    src={myPassQuery.data.qrDataUrl}
                    size={188}
                    alt={`Pickup QR code for ${myPassQuery.data.mealName ?? 'meal pass'}`}
                    downloadFileName={`pickup-pass-${myPassQuery.data.pass.id.slice(0, 8)}.png`}
                  />
                </div>
                <div className="mt-4 flex w-full flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      navigator.clipboard?.writeText(myPassQuery.data!.qrPayload);
                      showToast('info', 'Signed QR payload copied.');
                    }}
                  >
                    Copy token
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={regenerating}
                    onClick={() => void handleRegeneratePass()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Reissue
                  </Button>
                  <Link href="/captain" className="flex-1">
                    <Button size="sm" variant="primary" className="w-full">Open scanner</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-[10px] border border-dashed border-[#dcdcd8] p-4 text-xs leading-relaxed text-[#5d6070] dark:border-[#343644] dark:text-[#9a9da8]">
                <p>
                  Your HMAC-signed single-use QR pass is issued automatically once your payment locks and the batch order is placed.
                </p>
                {shareUrl ? (
                  <div className="flex flex-col items-center gap-2 rounded-[10px] bg-[#fafaf8] p-3 dark:bg-[#23252f]">
                    <div className="font-semibold text-[#282c3f] dark:text-white">
                      Share event to unlock the next price tier
                    </div>
                    <QrCanvas
                      value={shareUrl}
                      size={128}
                      alt={`Share QR code for ${activeEvent?.name ?? 'event'}`}
                      downloadFileName="event-share-qr.png"
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense fallback={<SkeletonBlock className="h-96" />}>
      <OrderPageInner />
    </Suspense>
  );
}
