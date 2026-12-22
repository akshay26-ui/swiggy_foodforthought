'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ApproveQuoteResponseSchema,
  AutoOrderTriggerResponseSchema,
  EventAnalyticsResponseSchema,
  EventDetailResponseSchema,
  EventListResponseSchema,
  GetQuotesResponseSchema,
  PublishEventResponseSchema,
  QuoteMealsResponseSchema,
  RecommendationResponseSchema,
  type MealSlot,
  type ValidationCheckResult,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Check, Copy, Plus, Send, Sparkles, XCircle } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLiveProgress } from '@/components/providers/LiveSocketProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { AuthGate } from '@/components/ui/AuthGate';
import { Button, DietaryDot, SimulatedBadge, SkeletonBlock, StatusChip } from '@/components/ui/primitives';
import { TierProgressBar } from '@/components/ui/TierProgressBar';
import { QrCanvas } from '@/components/ui/QrCanvas';
import CountUp from '@/components/vendor/react-bits/CountUp';
import { ApiClientError, apiRequest, getErrorMessage } from '@/lib/api-client';
import { formatEventDate, formatInr } from '@/lib/media';

export default function OrganiserPage() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { showToast } = useThemeToast();

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [mealPickerQuoteId, setMealPickerQuoteId] = useState<string | null>(null);
  const [checkedOverride, setCheckedOverride] = useState<string[] | null>(null);
  const [validationReport, setValidationReport] = useState<ValidationCheckResult[] | null>(null);
  const [form, setForm] = useState({
    name: 'Spring Designathon 2027',
    venue: 'Innovation Hall B, Rishihood University',
    eventDate: '2027-03-10T15:15:00.000Z',
    selectionDeadline: '2027-03-10T13:30:00.000Z',
    deliveryTime: '20:45',
    mealSlot: 'DINNER' as MealSlot,
    budgetPerPerson: 150,
    minThreshold: 50,
    targetParticipants: 150,
    sponsorContribution: 0,
    autoOrderEnabled: true,
  });

  const canManage = user?.role === 'ORGANISER' || user?.role === 'ADMIN';

  const eventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: Boolean(isAuthenticated && canManage),
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const eventsList = eventsQuery.data?.events ?? [];
  const activeEventId = selectedEventId || eventsList[0]?.id || '';

  const detailQuery = useQuery({
    queryKey: ['event-detail', activeEventId],
    enabled: Boolean(canManage && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}`, { schema: EventDetailResponseSchema, signal }),
  });

  const quotesQuery = useQuery({
    queryKey: ['event-quotes', activeEventId],
    enabled: Boolean(canManage && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/quotes`, { schema: GetQuotesResponseSchema, signal }),
  });

  const recQuery = useQuery({
    queryKey: ['event-rec', activeEventId],
    enabled: Boolean(canManage && activeEventId && (quotesQuery.data?.quotes.length ?? 0) > 0),
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await apiRequest(`/events/${activeEventId}/recommendation`, {
          schema: RecommendationResponseSchema,
          signal,
        });
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) return null;
        throw err;
      }
    },
  });

  const quoteMealsQuery = useQuery({
    queryKey: ['quote-meals', activeEventId, mealPickerQuoteId],
    enabled: Boolean(canManage && activeEventId && mealPickerQuoteId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/quotes/${mealPickerQuoteId}/meals`, {
        schema: QuoteMealsResponseSchema,
        signal,
      }),
  });

  const checkedMealIds =
    checkedOverride ?? quoteMealsQuery.data?.meals.slice(0, 3).map((m) => m.mealId) ?? [];

  const analyticsQuery = useQuery({
    queryKey: ['event-analytics', activeEventId],
    enabled: Boolean(canManage && activeEventId),
    retry: false,
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/analytics`, {
        schema: EventAnalyticsResponseSchema,
        signal,
      }),
  });

  const event = detailQuery.data ?? null;
  const { progress } = useLiveProgress({
    eventId: activeEventId || null,
    shareToken: event?.shareToken ?? null,
  });

  if (authLoading) return <SkeletonBlock className="h-96" />;

  if (!isAuthenticated || !canManage) {
    return (
      <AuthGate
        allowedRoles={['ORGANISER', 'ADMIN']}
        title="Organiser access required"
        description="Sign in as Organiser to create and publish events, run PulseAI negotiation, approve a kitchen quote, trigger batch orders, and inspect analytics."
      />
    );
  }

  const lockedCount = progress?.locked ?? event?.lockedCount ?? 0;
  const targetCount = progress?.target ?? event?.config.targetParticipants ?? 150;
  const currentPrice = progress?.pricePerMeal ?? 160;
  const quotes = quotesQuery.data?.quotes ?? [];
  const analytics = analyticsQuery.data ?? null;

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
      await queryClient.invalidateQueries();
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('create', async () => {
      const created = await apiRequest('/events', {
        method: 'POST',
        body: {
          ...form,
          expectedParticipants: form.targetParticipants,
          vegNonvegSplit: {
            veg: Math.round(form.targetParticipants * 0.6),
            nonVeg: form.targetParticipants - Math.round(form.targetParticipants * 0.6),
          },
        },
        schema: EventDetailResponseSchema,
      });
      setSelectedEventId(created.id);
      setFormOpen(false);
      showToast('success', `Created "${created.name}" in DRAFT.`);
    });
  };

  const shareUrl =
    typeof window !== 'undefined' && event?.shareToken
      ? `${window.location.origin}/order?share=${encodeURIComponent(event.shareToken)}`
      : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeae7] pb-6 dark:border-[#2a2c38]">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {event ? <StatusChip status={event.status} /> : null}
            <SimulatedBadge label="Simulated RFQ & auto-order" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold tracking-[-0.025em]">
              {event?.name ?? 'Organiser Desk'}
            </h1>
            {eventsList.length > 1 ? (
              <select
                aria-label="Select event"
                value={activeEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setMealPickerQuoteId(null);
                  setValidationReport(null);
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
          {event ? (
            <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">
              {event.venue} · Budget {formatInr(event.config.budgetPerPerson)} · Min {event.config.minThreshold} · Target {event.config.targetParticipants} · {formatEventDate(event.eventDate)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setFormOpen((v) => !v)}>
            <Plus className="h-4 w-4" />
            {formOpen ? 'Close form' : 'New event'}
          </Button>
          {event?.status === 'DRAFT' ? (
            <Button
              variant="primary"
              size="sm"
              loading={busy === 'publish'}
              onClick={() =>
                void runAction('publish', async () => {
                  const res = await apiRequest(`/events/${event.id}/publish`, {
                    method: 'POST',
                    schema: PublishEventResponseSchema,
                  });
                  showToast('success', `Published! Share token: ${res.shareToken.slice(0, 10)}…`);
                })
              }
            >
              <Send className="h-4 w-4" />
              Publish event
            </Button>
          ) : null}
          {event && (event.status === 'OPEN' || event.status === 'NEGOTIATING') ? (
            <Button
              variant="primary"
              size="sm"
              loading={busy === 'negotiate'}
              onClick={() =>
                void runAction('negotiate', async () => {
                  await apiRequest(`/events/${event.id}/negotiate`, {
                    method: 'POST',
                  });
                  showToast('success', 'PulseAI generated 5 simulated partner kitchen bids.');
                })
              }
            >
              <Sparkles className="h-4 w-4" />
              Negotiate bids (PulseAI)
            </Button>
          ) : null}
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={(e) => void handleCreate(e)} className="panel grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <h2 className="text-base font-bold">Create campus event</h2>
            <p className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
              Saves a real DRAFT event in PostgreSQL and automatically assigns campus captains.
            </p>
          </div>
          {[
            { label: 'Event name', key: 'name' as const, type: 'text' },
            { label: 'Venue', key: 'venue' as const, type: 'text' },
            { label: 'Delivery time (HH:MM)', key: 'deliveryTime' as const, type: 'text' },
            { label: 'Budget per person (₹)', key: 'budgetPerPerson' as const, type: 'number' },
            { label: 'Min threshold', key: 'minThreshold' as const, type: 'number' },
            { label: 'Target participants', key: 'targetParticipants' as const, type: 'number' },
          ].map((f) => (
            <label key={f.key} htmlFor={`evt-${f.key}`} className="flex flex-col gap-1 text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
              <span>{f.label}</span>
              <input
                id={`evt-${f.key}`}
                type={f.type}
                required
                value={form[f.key]}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                  }))
                }
                className="h-10 rounded-[10px] border border-[#dcdcd8] bg-white px-3 text-sm font-normal text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
              />
            </label>
          ))}
          <label htmlFor="evt-slot" className="flex flex-col gap-1 text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
            <span>Meal slot</span>
            <select
              id="evt-slot"
              value={form.mealSlot}
              onChange={(e) => setForm((p) => ({ ...p, mealSlot: e.target.value as MealSlot }))}
              className="h-10 rounded-[10px] border border-[#dcdcd8] bg-white px-3 text-sm font-normal text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
            >
              <option value="BREAKFAST">Breakfast</option>
              <option value="LUNCH">Lunch</option>
              <option value="DINNER">Dinner</option>
              <option value="SNACKS">Snacks</option>
            </select>
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={form.autoOrderEnabled}
              onChange={(e) => setForm((p) => ({ ...p, autoOrderEnabled: e.target.checked }))}
              className="h-4 w-4 accent-[#fc8019]"
            />
            Pre-authorise auto-order
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={busy === 'create'}>Create DRAFT event</Button>
          </div>
        </form>
      ) : null}

      {event ? (
        <>
          <div className="panel grid gap-6 p-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <CountUp to={lockedCount} from={0} trigger="load" mode="roll" easing="expo" duration={0.7} className="tabular font-mono text-4xl font-bold" />
                <span className="text-base text-[#5d6070] dark:text-[#9a9da8]">/ {targetCount} meals locked</span>
              </div>
              <TierProgressBar
                className="mt-3"
                value={lockedCount}
                max={targetCount}
                label={
                  progress?.nextTierAt && progress?.nextTierPrice
                    ? `${Math.max(0, progress.nextTierAt - lockedCount)} more unlock ${formatInr(progress.nextTierPrice)}/meal`
                    : 'Live volume tier progress'
                }
                valueLabel={`${formatInr(currentPrice)}/meal`}
              />
            </div>

            <div className="space-y-2">
              {shareUrl ? (
                <div className="flex flex-col gap-3 rounded-[10px] bg-[#fafaf8] p-3 text-xs sm:flex-row sm:items-center dark:bg-[#23252f]">
                  <QrCanvas
                    value={shareUrl}
                    size={108}
                    alt={`Share link QR code for ${event.name}`}
                    downloadFileName={`${event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-share-qr.png`}
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <div className="font-semibold text-[#5d6070] dark:text-[#9a9da8]">
                        Student share link &amp; QR
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5d6070] dark:text-[#9a9da8]">
                        Scan with any phone camera to open meal selection.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
                        {shareUrl}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          navigator.clipboard?.writeText(shareUrl);
                          showToast('info', 'Share link copied.');
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-[10px] border border-dashed border-[#dcdcd8] p-3 text-xs text-[#5d6070] dark:border-[#343644]">
                  Publish this DRAFT event to generate a share link, scannable QR code, and outbound PulseAI RFQ.
                </div>
              )}
              <Button
                size="sm"
                variant="primary"
                className="w-full"
                loading={busy === 'order'}
                onClick={() =>
                  void runAction('order', async () => {
                    const res = await apiRequest(`/events/${event.id}/trigger-order`, {
                      method: 'POST',
                      schema: AutoOrderTriggerResponseSchema,
                    });
                    setValidationReport(res.validationReport);
                    showToast(
                      res.triggered ? 'success' : res.duplicate ? 'info' : 'warn',
                      res.triggered
                        ? `Batch ${res.batch?.batchKey ?? ''} placed!`
                        : res.duplicate
                          ? 'Batch already placed (duplicate prevented).'
                          : 'Validation checks did not pass — review checklist below.',
                    );
                  })
                }
              >
                Trigger batch order &amp; inspect 5 checks
              </Button>
            </div>
          </div>

          {validationReport ? (
            <section className="panel p-6">
              <h2 className="text-base font-bold">Auto-order validation report</h2>
              <ul className="mt-3 divide-y divide-[#eaeae7] dark:divide-[#2a2c38]">
                {validationReport.map((item) => (
                  <li key={item.check} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <div>
                      <div className="font-mono text-xs font-semibold">{item.check}</div>
                      <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">{item.message}</div>
                    </div>
                    {item.passed ? <Check className="h-4 w-4 shrink-0 text-[#1b7f4b]" /> : <XCircle className="h-4 w-4 shrink-0 text-[#c62828]" />}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="panel p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Simulated vendor quotes</h2>
                <p className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                  Only the event organiser ({user?.role}) can approve one kitchen quote and its menu items.
                </p>
              </div>
              <Link href="/pulse-ai" className="text-xs font-semibold text-[#fc8019] hover:underline">
                View PulseAI scoring →
              </Link>
            </div>

            {quotes.length === 0 ? (
              <div className="mt-5 rounded-[10px] border border-dashed border-[#dcdcd8] p-8 text-center text-sm text-[#5d6070]">
                No quotes yet. Publish the event, then click <strong>Negotiate bids (PulseAI)</strong>.
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#eaeae7] text-xs font-medium text-[#5d6070] dark:border-[#2a2c38] dark:text-[#9a9da8]">
                      <th className="py-2.5 pr-4">Kitchen</th>
                      <th className="py-2.5 px-3">Base</th>
                      <th className="py-2.5 px-3">50+</th>
                      <th className="py-2.5 px-3">100+</th>
                      <th className="py-2.5 px-3">150+</th>
                      <th className="py-2.5 px-3">Capacity</th>
                      <th className="py-2.5 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaeae7] dark:divide-[#2a2c38]">
                    {quotes.map((q) => {
                      const tierPrice = (min: number) =>
                        q.tierPrices.find((t) => t.minParticipants === min)?.pricePerMeal ?? null;
                      const isRec = recQuery.data?.recommendedQuoteId === q.id;
                      const isApproved = q.status === 'ACCEPTED';
                      return (
                        <tr key={q.id} className={isApproved ? 'bg-[#fff8f0] dark:bg-[#261a10]' : ''}>
                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-2 font-semibold">
                              {q.restaurantName}
                              {isRec ? (
                                <span className="rounded-full bg-[#f3c334] px-2 py-0.5 text-[10px] font-bold text-[#282c3f]">
                                  Recommended
                                </span>
                              ) : null}
                            </div>
                            <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">{q.label}</div>
                          </td>
                          <td className="tabular py-3.5 px-3">{q.details ? formatInr(q.details.basePrice) : '—'}</td>
                          <td className="tabular py-3.5 px-3">{tierPrice(50) ? formatInr(tierPrice(50)!) : '—'}</td>
                          <td className="tabular py-3.5 px-3">{tierPrice(100) ? formatInr(tierPrice(100)!) : '—'}</td>
                          <td className="tabular py-3.5 px-3 font-bold text-[#fc8019]">{tierPrice(150) ? formatInr(tierPrice(150)!) : '—'}</td>
                          <td className="tabular py-3.5 px-3">{q.details?.capacity ?? '—'}</td>
                          <td className="py-3.5 pl-3 text-right">
                            {isApproved ? (
                              <StatusChip status="ACCEPTED" />
                            ) : q.status === 'REJECTED' ? (
                              <StatusChip status="REJECTED" />
                            ) : event.status === 'NEGOTIATING' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={user?.role !== 'ORGANISER'}
                                onClick={() => {
                                  setCheckedOverride(null);
                                  setMealPickerQuoteId(q.id);
                                }}
                              >
                                Choose meals &amp; approve
                              </Button>
                            ) : (
                              <StatusChip status={q.status} />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {mealPickerQuoteId ? (
              <div className="mt-5 rounded-[12px] border border-[#fc8019]/40 bg-[#fff8f0] p-5 dark:bg-[#261a10]">
                <h3 className="text-sm font-bold">Select approved menu items</h3>
                {quoteMealsQuery.isLoading ? (
                  <SkeletonBlock className="mt-3 h-24" />
                ) : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {(quoteMealsQuery.data?.meals ?? []).map((meal) => {
                      const checked = checkedMealIds.includes(meal.mealId);
                      return (
                        <label
                          key={meal.mealId}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-[#eaeae7] bg-white px-3 py-2.5 text-xs dark:border-[#343644] dark:bg-[#181920]"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...checkedMealIds, meal.mealId]
                                  : checkedMealIds.filter((id) => id !== meal.mealId);
                                setCheckedOverride(next);
                              }}
                              className="h-3.5 w-3.5 accent-[#fc8019]"
                            />
                            <DietaryDot type={meal.isVeg ? 'veg' : 'non-veg'} />
                            <span className="font-semibold">{meal.name}</span>
                          </div>
                          <span className="tabular font-bold">{formatInr(meal.price)}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setMealPickerQuoteId(null)}>
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={checkedMealIds.length === 0}
                    loading={busy === 'approve'}
                    onClick={() =>
                      void runAction('approve', async () => {
                        const res = await apiRequest(`/events/${event.id}/approve-quote`, {
                          method: 'POST',
                          body: {
                            quoteId: mealPickerQuoteId,
                            approvedMealIds: checkedMealIds,
                          },
                          schema: ApproveQuoteResponseSchema,
                        });
                        setMealPickerQuoteId(null);
                        showToast('success', `Approved ${res.approvedQuote.restaurantName} — event now ${res.eventStatus}!`);
                      })
                    }
                  >
                    Approve quote ({checkedMealIds.length} meals)
                  </Button>
                </div>
              </div>
            ) : null}
          </section>

          {analytics ? (
            <section className="panel space-y-6 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-lg font-bold">
                    <BarChart3 className="h-5 w-5 text-[#fc8019]" /> Event analytics
                  </h2>
                  <p className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                    {analytics.financials.note}
                  </p>
                </div>
                <SimulatedBadge label="Live DB analytics" />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[12px] bg-[#fafaf8] p-4 dark:bg-[#23252f]">
                  <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">Organiser budget savings</div>
                  <div className="tabular font-display mt-1 text-2xl font-bold text-[#1b7f4b]">
                    {formatInr(analytics.financials.organiserBudgetSavings)}
                  </div>
                </div>
                <div className="rounded-[12px] bg-[#fafaf8] p-4 dark:bg-[#23252f]">
                  <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">Gross order value</div>
                  <div className="tabular font-display mt-1 text-2xl font-bold">
                    {formatInr(analytics.financials.grossOrderValue)}
                  </div>
                </div>
                <div className="rounded-[12px] bg-[#fafaf8] p-4 dark:bg-[#23252f]">
                  <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">Platform contribution est.</div>
                  <div className="tabular font-display mt-1 text-2xl font-bold text-[#fc8019]">
                    {formatInr(analytics.financials.platformContributionEstimate)}
                  </div>
                </div>
                <div className="rounded-[12px] bg-[#fafaf8] p-4 dark:bg-[#23252f]">
                  <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">QR handover accuracy</div>
                  <div className="tabular font-display mt-1 text-2xl font-bold">
                    {analytics.kpis.qrHandoverAccuracy.percent !== null
                      ? `${analytics.kpis.qrHandoverAccuracy.percent}%`
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-5">
                {analytics.funnel.map((stage) => (
                  <div key={stage.stage} className="rounded-[10px] border border-[#eaeae7] p-3 text-center dark:border-[#2a2c38]">
                    <div className="text-[11px] font-medium text-[#5d6070] dark:text-[#9a9da8]">{stage.label}</div>
                    <div className="tabular font-mono mt-1 text-xl font-bold">{stage.count}</div>
                    <div className="text-[10px] text-[#fc8019]">{stage.percentageOfRegistered}%</div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
