'use client';

import React, { useState } from 'react';
import {
  EventListResponseSchema,
  GetQuotesResponseSchema,
} from '@campuspulse/shared';
import { useQuery } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { AuthGate } from '@/components/ui/AuthGate';
import { SimulatedBadge, SkeletonBlock, StatusChip } from '@/components/ui/primitives';
import { apiRequest } from '@/lib/api-client';
import { formatEventDate, formatInr } from '@/lib/media';

export default function PartnerPage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [selectedEventId, setSelectedEventId] = useState('');

  const eventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const eventsList = eventsQuery.data?.events ?? [];
  const activeEventId = selectedEventId || eventsList[0]?.id || '';

  const quotesQuery = useQuery({
    queryKey: ['event-quotes', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/quotes`, {
        schema: GetQuotesResponseSchema,
        signal,
      }),
  });

  if (authLoading) return <SkeletonBlock className="h-96" />;

  if (!isAuthenticated) {
    return (
      <AuthGate
        allowedRoles={['ORGANISER', 'ADMIN']}
        title="Sign in to inspect partner kitchen bids"
        description="View the simulated restaurant RFQ offers, volume pricing tiers, capacity limits, packaging specs, and counter-offer history stored in PostgreSQL."
      />
    );
  }

  const quotes = quotesQuery.data?.quotes ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#eaeae7] pb-6 dark:border-[#2a2c38]">
        <div>
          <SimulatedBadge label="Simulated vendor responses · read-only portal" />
          <h1 className="font-display mt-2 text-3xl font-bold tracking-[-0.025em]">Partner kitchens</h1>
          <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">
            No real restaurants are connected and no vendor write account is seeded. Organisers trigger and approve simulated bids from PulseAI / Organiser.
          </p>
        </div>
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
      </div>

      {quotes.length === 0 ? (
        <div className="panel p-8 text-sm text-[#5d6070] dark:text-[#9a9da8]">
          No simulated vendor quotes exist yet for this event. Run negotiation in Organiser or PulseAI Desk first.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {quotes.map((q) => {
            const tier = (min: number) =>
              q.tierPrices.find((t) => t.minParticipants === min)?.pricePerMeal ?? null;
            return (
              <div key={q.id} className="panel flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-[#fc8019]" />
                      <h2 className="font-bold">{q.restaurantName}</h2>
                    </div>
                    <StatusChip status={q.status} />
                  </div>
                  <p className="mt-2 text-xs text-[#5d6070] dark:text-[#9a9da8]">
                    {q.label} · Valid until {formatEventDate(q.validUntil)}
                  </p>

                  <div className="mt-4 grid grid-cols-3 divide-x divide-[#eaeae7] rounded-[10px] border border-[#eaeae7] text-center dark:divide-[#2a2c38] dark:border-[#2a2c38]">
                    <div className="p-2.5">
                      <div className="text-[11px] text-[#5d6070]">50+</div>
                      <div className="tabular mt-0.5 font-bold">{tier(50) ? formatInr(tier(50)!) : '—'}</div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-[11px] text-[#5d6070]">100+</div>
                      <div className="tabular mt-0.5 font-bold">{tier(100) ? formatInr(tier(100)!) : '—'}</div>
                    </div>
                    <div className="p-2.5">
                      <div className="text-[11px] text-[#5d6070]">150+</div>
                      <div className="tabular mt-0.5 font-bold text-[#fc8019]">
                        {tier(150) ? formatInr(tier(150)!) : '—'}
                      </div>
                    </div>
                  </div>

                  {q.details ? (
                    <div className="mt-4 space-y-1.5 text-xs text-[#5d6070] dark:text-[#9a9da8]">
                      <div>Capacity: <strong className="text-[#1e202d] dark:text-white">{q.details.capacity} packs</strong></div>
                      <div>Window: {q.details.deliveryWindow} · {q.details.packaging}</div>
                      <div>Substitutions: {q.details.substitutionPolicy}</div>
                      {q.details.counterOffer ? (
                        <div className="mt-2 rounded-[8px] bg-[#fff8f0] p-2.5 text-[#9a4800] dark:bg-[#261a10] dark:text-[#fdba74]">
                          Counter-offer @ {q.details.counterOffer.tier}: {formatInr(q.details.counterOffer.vendorCounterPrice)} → {formatInr(q.details.counterOffer.revisedPrice)} ({q.details.counterOffer.reason})
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
