'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  EventListResponseSchema,
  GetQuotesResponseSchema,
  RecommendationResponseSchema,
  RfqResponseSchema,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { AuthGate } from '@/components/ui/AuthGate';
import { TierProgressBar } from '@/components/ui/TierProgressBar';
import { Button, SimulatedBadge, SkeletonBlock } from '@/components/ui/primitives';
import { ApiClientError, apiRequest, getErrorMessage } from '@/lib/api-client';
import { formatInr } from '@/lib/media';

export default function PulseAiPage() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { showToast } = useThemeToast();
  const [selectedEventId, setSelectedEventId] = useState('');
  const [negotiating, setNegotiating] = useState(false);

  const eventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const eventsList = eventsQuery.data?.events ?? [];
  const activeEventId = selectedEventId || eventsList[0]?.id || '';

  const rfqQuery = useQuery({
    queryKey: ['event-rfq', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId),
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        return await apiRequest(`/events/${activeEventId}/rfq`, {
          schema: RfqResponseSchema,
          signal,
        });
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) return null;
        throw err;
      }
    },
  });

  const quotesQuery = useQuery({
    queryKey: ['event-quotes', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/quotes`, {
        schema: GetQuotesResponseSchema,
        signal,
      }),
  });

  const recQuery = useQuery({
    queryKey: ['event-rec', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId && (quotesQuery.data?.quotes.length ?? 0) > 0),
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

  if (authLoading) return <SkeletonBlock className="h-96" />;

  if (!isAuthenticated) {
    return (
      <AuthGate
        allowedRoles={['ORGANISER', 'ADMIN']}
        title="Sign in to open PulseAI Deal Desk"
        description="Inspect the real outbound RFQ JSON, simulated partner bids, and deterministic or OpenAI-backed scoring rubric."
      />
    );
  }

  const handleNegotiate = async () => {
    if (!activeEventId) return;
    setNegotiating(true);
    try {
      await apiRequest(`/events/${activeEventId}/negotiate`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['event-rfq', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['event-quotes', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['event-rec', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      showToast('success', 'Simulated RFQ sent and 5 partner quotes scored.');
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setNegotiating(false);
    }
  };

  const canNegotiate = user?.role === 'ORGANISER' || user?.role === 'ADMIN';
  const rec = recQuery.data ?? null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeae7] pb-6 dark:border-[#2a2c38]">
        <div>
          <SimulatedBadge label="Simulated RFQ · never commits money without organiser approval" />
          <h1 className="font-display mt-2 text-3xl font-bold tracking-[-0.025em]">PulseAI Deal Desk</h1>
          <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">
            Evaluates simulated kitchen bids across price, capacity, menu fit, and fulfilment risk.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {eventsList.length > 1 ? (
            <select
              aria-label="Select event"
              value={activeEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="h-9 rounded-[8px] border border-[#dcdcd8] bg-white px-2.5 text-xs font-medium dark:border-[#343644] dark:bg-[#181920]"
            >
              {eventsList.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.name}</option>
              ))}
            </select>
          ) : null}
          <Button
            size="sm"
            variant="primary"
            disabled={!canNegotiate || !activeEventId}
            loading={negotiating}
            onClick={() => void handleNegotiate()}
          >
            <Sparkles className="h-3.5 w-3.5" /> Generate bids &amp; score
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[14px] bg-[#282c3f] p-6 text-white">
          <h2 className="text-sm font-semibold text-[#f3c334]">Outbound RFQ specification</h2>
          {rfqQuery.data ? (
            <pre className="mt-3 overflow-x-auto font-mono text-xs leading-relaxed text-white/90">
              {JSON.stringify(rfqQuery.data.rfq.payload, null, 2)}
            </pre>
          ) : (
            <p className="mt-3 text-xs text-white/70">
              No RFQ stored yet. Publish the event in Organiser or click Generate bids &amp; score.
            </p>
          )}
        </div>

        <div className="panel p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#5d6070] dark:text-[#9a9da8]">Recommended offer</h2>
            {rec ? (
              <span className="font-mono text-[10px] font-semibold text-[#fc8019]">{rec.source}</span>
            ) : null}
          </div>
          {rec ? (
            <>
              <div className="font-display mt-2 text-2xl font-bold">{rec.recommendedRestaurant}</div>
              <div className="mt-1 text-sm font-semibold text-[#1b7f4b] dark:text-[#6ee7b7]">
                {formatInr(rec.estimatedPrice)}/meal at {rec.recommendedTier} tier · score {rec.scores.total}/100
              </div>
              <ul className="mt-4 space-y-2 text-sm text-[#282c3f] dark:text-[#ededf0]">
                {rec.reasons.map((r) => (
                  <li key={r} className="rounded-[8px] bg-[#fafaf8] px-3 py-2 dark:bg-[#23252f]">
                    {r}
                  </li>
                ))}
              </ul>
              <div className="mt-5">
                <Link href="/organiser">
                  <Button variant="primary" size="sm">Approve in Organiser</Button>
                </Link>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-[#5d6070] dark:text-[#9a9da8]">
              Generate vendor bids to compute ranked scores and recommendation reasons.
            </p>
          )}
        </div>
      </div>

      {rec ? (
        <section className="panel p-6">
          <h2 className="text-base font-bold">Weighted rubric breakdown</h2>
          <p className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
            Price &amp; Value · Capacity &amp; Reliability · Menu Fit · Fulfilment &amp; Risk
          </p>
          <div className="mt-5 divide-y divide-[#eaeae7] dark:divide-[#2a2c38]">
            {rec.rankedQuotes.map((q) => (
              <div key={q.quoteId} className="grid gap-4 py-4 md:grid-cols-[220px_1fr_72px] md:items-center">
                <div>
                  <div className="font-semibold">{q.restaurantName}</div>
                  <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                    Tier {q.recommendedTier} · {formatInr(q.estimatedPrice)}/meal
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <TierProgressBar value={q.scores.priceAndValue} max={100} label="Price" valueLabel={`${q.scores.priceAndValue}`} />
                  <TierProgressBar value={q.scores.capacityAndReliability} max={100} label="Capacity" valueLabel={`${q.scores.capacityAndReliability}`} />
                  <TierProgressBar value={q.scores.menuFit} max={100} label="Menu fit" valueLabel={`${q.scores.menuFit}`} />
                  <TierProgressBar value={q.scores.fulfilmentAndRisk} max={100} label="Fulfilment" valueLabel={`${q.scores.fulfilmentAndRisk}`} />
                </div>
                <div className="tabular text-right font-mono text-lg font-bold">{q.scores.total}</div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
