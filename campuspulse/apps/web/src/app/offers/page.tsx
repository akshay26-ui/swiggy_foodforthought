import React from 'react';
import Link from 'next/link';
import { ArrowRight, BadgePercent, Sparkles } from 'lucide-react';
import { StorefrontFooter } from '@/components/storefront/StorefrontFooter';
import { SwiggyNavbar } from '@/components/storefront/SwiggyNavbar';
import { STOREFRONT_RESTAURANTS } from '@/data/storefront-catalog';

const TIERS = [
  { count: '1–49 locked', price: '₹160', note: 'Standard single-order baseline' },
  { count: '50–99 locked', price: '₹150', note: 'Save ₹10 on every meal retroactively' },
  { count: '100–149 locked', price: '₹140', note: 'Save ₹20 on every meal retroactively' },
  { count: '150+ locked', price: '₹125', note: 'Best CampusPulse bulk rate unlocked' },
];

export default function OffersPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-[#1e202d] dark:bg-[#0f1014] dark:text-[#ededf0]">
      <SwiggyNavbar variant="surface" />
      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-12 px-4 py-12 sm:px-8">
        <div className="rounded-3xl bg-[#fc8019] p-8 text-white sm:p-10">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wide">
            <BadgePercent className="h-3.5 w-3.5" />
            Offers &amp; Bulk Tiers (Simulated)
          </div>
          <h1 className="font-display mt-3 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
            Group discounts that get cheaper as more students join
          </h1>
          <p className="mt-2 max-w-[60ch] text-sm text-white/90">
            CampusPulse applies retrospective volume pricing across the entire batch once threshold milestones unlock.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TIERS.map((t) => (
              <div key={t.count} className="rounded-2xl bg-white p-4 text-[#1e202d]">
                <div className="text-xs font-semibold text-[#686b78]">{t.count}</div>
                <div className="font-display mt-1 text-3xl font-extrabold text-[#fc8019]">{t.price}</div>
                <div className="mt-1 text-xs text-[#5d6070]">{t.note}</div>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <Link
              href="/campuspulse"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#111216] px-6 text-sm font-bold text-white hover:bg-[#23252f]"
            >
              <Sparkles className="h-4 w-4 text-[#f3c334]" />
              Open CampusPulse
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <section>
          <h2 className="font-display text-2xl font-extrabold">Restaurant deals near Rishihood University</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STOREFRONT_RESTAURANTS.map((r) => (
              <Link
                key={r.slug}
                href={`/restaurants?restaurant=${encodeURIComponent(r.slug)}`}
                className="flex items-center justify-between rounded-2xl border border-[#e9e9eb] p-5 transition-colors hover:border-[#fc8019] dark:border-[#282a36] dark:bg-[#181920]"
              >
                <div>
                  <div className="font-display text-base font-bold">{r.name}</div>
                  <div className="text-xs text-[#686b78] dark:text-[#9a9da8]">{r.area}</div>
                </div>
                <span className="rounded-full bg-[#fff2e6] px-3 py-1 text-xs font-extrabold text-[#e55a00]">
                  {r.offer}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <StorefrontFooter />
    </div>
  );
}
