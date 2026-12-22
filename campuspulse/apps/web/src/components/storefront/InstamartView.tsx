'use client';

import React from 'react';
import Link from 'next/link';
import { PantryGroupResponseSchema, PantryGroupsListResponseSchema } from '@campuspulse/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, PackageCheck, Zap } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { INSTAMART_CATALOG } from '@/data/storefront-catalog';
import { apiRequest } from '@/lib/api-client';
import { formatInr } from '@/lib/media';
import { StorefrontFooter } from './StorefrontFooter';
import { SwiggyNavbar } from './SwiggyNavbar';

export const InstamartView: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { showToast } = useThemeToast();

  const groupsQuery = useQuery({
    queryKey: ['pantry-groups'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/pantry/groups', { schema: PantryGroupsListResponseSchema, signal }),
  });

  const groupId = groupsQuery.data?.groups[0]?.id ?? null;
  const pantryQuery = useQuery({
    queryKey: ['pantry-group', groupId],
    enabled: Boolean(isAuthenticated && groupId),
    queryFn: ({ signal }) =>
      apiRequest(`/pantry/${groupId}`, { schema: PantryGroupResponseSchema, signal }),
  });

  const liveItems = pantryQuery.data?.items ?? [];

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f5faf8] text-[#1e202d] dark:bg-[#0b1512] dark:text-[#ededf0]">
      <SwiggyNavbar variant="surface" />

      <section className="bg-[#0d7a5f] text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-6 px-4 py-12 sm:px-8">
          <div className="max-w-[600px]">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wide">
              <Zap className="h-3.5 w-3.5" />
              Instamart Mode · Simulated
            </div>
            <h1 className="font-display mt-3 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
              Groceries &amp; hostel essentials in 10 minutes
            </h1>
            <p className="mt-2 text-sm text-white/85">
              Rishihood University campus delivery paired directly with CampusPulse Hostel Pantry auto-replenishment.
            </p>
          </div>
          <Link
            href="/rescue-pantry"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-[#0b4d3c] transition-colors hover:bg-[#e6f6f1]"
          >
            Open Hostel Pantry Console
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-12 px-4 py-12 sm:px-8">
        {liveItems.length > 0 ? (
          <section className="rounded-2xl border border-[#b9ddd0] bg-white p-6 dark:border-[#1c3d32] dark:bg-[#122620]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-[#0b4d3c] dark:text-[#6ee7b7]">
                <PackageCheck className="h-5 w-5" />
                Live Hostel Pantry Stock (PostgreSQL)
              </h2>
              <Link href="/rescue-pantry" className="text-xs font-bold text-[#0d7a5f] hover:underline">
                Manage stock &amp; checkout refill →
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {liveItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-[#d6ebe3] bg-[#f7fbf9] px-4 py-3 text-xs dark:border-[#1c3d32] dark:bg-[#0d1f1a]"
                >
                  <div>
                    <div className="font-bold">{item.name}</div>
                    <div className="text-[#5d6070] dark:text-[#9cc7b8]">
                      {item.quantity} {item.unit} (reorder ≤ {item.reorderPoint})
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      item.lowStock
                        ? 'bg-[#feeeee] text-[#8e1b1b]'
                        : 'bg-[#e6f6f1] text-[#0d7a5f]'
                    }`}
                  >
                    {item.lowStock ? 'Low' : 'OK'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em]">
            Daily essentials near Rishihood University
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {INSTAMART_CATALOG.map((item) => (
              <div
                key={item.name}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#d6ebe3] bg-white p-4 dark:border-[#1c3d32] dark:bg-[#122620]"
              >
                <div className="aspect-[16/10] overflow-hidden rounded-xl bg-[#f2faf7]">
                  <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#0d7a5f] dark:text-[#6ee7b7]">
                  <span>{item.category}</span>
                  <span>{item.eta}</span>
                </div>
                <h3 className="mt-1 text-base font-bold">{item.name}</h3>
                <p className="text-xs text-[#686b78] dark:text-[#9cc7b8]">{item.pack}</p>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-lg font-extrabold">{formatInr(item.price)}</span>
                    <span className="text-xs text-[#686b78] line-through">{formatInr(item.mrp)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        'info',
                        `${item.name} previewed — use Hostel Pantry Console for real simulated Instamart checkout.`,
                      )
                    }
                    className="h-9 cursor-pointer rounded-lg border border-[#0d7a5f] px-4 text-xs font-extrabold uppercase text-[#0d7a5f] transition-colors hover:bg-[#0d7a5f] hover:text-white dark:text-[#6ee7b7]"
                  >
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <StorefrontFooter />
    </div>
  );
};
