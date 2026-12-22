'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  STOREFRONT_CATEGORIES,
  STOREFRONT_RESTAURANTS,
  type StorefrontRestaurant,
} from '@/data/storefront-catalog';
import { DietaryDot } from '@/components/ui/primitives';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { formatInr } from '@/lib/media';
import { StorefrontFooter } from './StorefrontFooter';
import { SwiggyNavbar } from './SwiggyNavbar';

type SortKey = 'relevance' | 'rating' | 'time' | 'cost';

const CITY_PILLS = [
  'Best Restaurants in Sonipat',
  'Best Restaurants in Delhi',
  'Best Restaurants in Gurugram',
  'Best Restaurants in Noida',
  'Best Restaurants in Chandigarh',
  'Best Restaurants in Pune',
  'Best Restaurants in Bengaluru',
  'Best Restaurants in Mumbai',
  'Best Restaurants in Hyderabad',
  'Best Restaurants in Jaipur',
  'Best Restaurants in Kolkata',
];

const EXTRA_CITY_PILLS = [
  'Best Restaurants in Ahmedabad',
  'Best Restaurants in Lucknow',
  'Best Restaurants in Dehradun',
  'Best Restaurants in Indirapuram',
];

const CUISINE_PILLS: Array<{ label: string; query: string }> = [
  { label: 'North Indian Near Me', query: 'Paneer' },
  { label: 'South Indian Near Me', query: 'Dosa' },
  { label: 'Biryani Near Me', query: 'Biryani' },
  { label: 'Pizza Near Me', query: 'Pizza' },
  { label: 'Chinese Near Me', query: 'Noodles' },
  { label: 'Pure Veg Near Me', query: 'Jain' },
  { label: 'Snacks & Chai Near Me', query: 'Chai' },
  { label: 'Tandoor Bowls Near Me', query: 'Bowl' },
];

export const RestaurantsView: React.FC = () => {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const initialSlug = searchParams.get('restaurant') ?? '';
  const startSearchOpen = searchParams.get('focus') === 'search' || Boolean(initialQ);

  const { showToast } = useThemeToast();
  const [query, setQuery] = useState(initialQ);
  const [searchOpen, setSearchOpen] = useState(startSearchOpen);
  const [sortBy, setSortBy] = useState<SortKey>('relevance');
  const [sortOpen, setSortOpen] = useState(false);
  const [fastDelivery, setFastDelivery] = useState(false);
  const [ratingHigh, setRatingHigh] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);
  const [under300, setUnder300] = useState(false);
  const [offersOnly, setOffersOnly] = useState(false);
  const [bulkOnly, setBulkOnly] = useState(false);
  const [showMoreCities, setShowMoreCities] = useState(false);
  const [mindEdge, setMindEdge] = useState<'start' | 'mid' | 'end'>('start');
  const [chainEdge, setChainEdge] = useState<'start' | 'mid' | 'end'>('start');
  const [scrollPct, setScrollPct] = useState(0);
  const [activeRest, setActiveRest] = useState<StorefrontRestaurant | null>(() =>
    initialSlug
      ? (STOREFRONT_RESTAURANTS.find((r) => r.slug === initialSlug) ?? null)
      : null,
  );

  const mindRef = useRef<HTMLDivElement>(null);
  const chainRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLElement>(null);

  const scrollLane = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    ref.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const handleMindScroll = () => {
    const el = mindRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (el.scrollLeft <= 4) setMindEdge('start');
    else if (el.scrollLeft >= max - 4) setMindEdge('end');
    else setMindEdge('mid');
  };

  const handleChainScroll = () => {
    const el = chainRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScrollPct(max > 0 ? Math.min(1, Math.max(0, el.scrollLeft / max)) : 0);
    if (el.scrollLeft <= 4) setChainEdge('start');
    else if (el.scrollLeft >= max - 4) setChainEdge('end');
    else setChainEdge('mid');
  };

  const applyCuisineShortcut = (q: string) => {
    setQuery(q);
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = STOREFRONT_RESTAURANTS.filter((r) => {
      if (fastDelivery && r.minMins > 20) return false;
      if (ratingHigh && r.rating < 4.5) return false;
      if (vegOnly && !r.vegOnly) return false;
      if (under300 && r.costForTwo >= 300) return false;
      if (offersOnly && !r.offer) return false;
      if (bulkOnly && !r.groupOrderReady) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.cuisines.some((c) => c.toLowerCase().includes(q)) ||
        r.featuredDishes.some((d) => d.name.toLowerCase().includes(q))
      );
    });
    if (sortBy === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    if (sortBy === 'time') return [...list].sort((a, b) => a.minMins - b.minMins);
    if (sortBy === 'cost') return [...list].sort((a, b) => a.costForTwo - b.costForTwo);
    return list;
  }, [query, fastDelivery, ratingHigh, vegOnly, under300, offersOnly, bulkOnly, sortBy]);

  const sortLabel: Record<SortKey, string> = {
    relevance: 'Sort By',
    rating: 'Rating',
    time: 'Delivery Time',
    cost: 'Cost: Low to High',
  };

  const hasFilters = Boolean(
    query || fastDelivery || ratingHigh || vegOnly || under300 || offersOnly || bulkOnly || sortBy !== 'relevance',
  );

  const visibleCities = showMoreCities ? [...CITY_PILLS, ...EXTRA_CITY_PILLS] : CITY_PILLS;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-[#02060c] dark:bg-[#0f1014] dark:text-[#ededf0]">
      <SwiggyNavbar
        variant="surface"
        onSearchToggle={() => {
          setSearchOpen(true);
          window.setTimeout(() => document.getElementById('restaurants-search')?.focus(), 40);
        }}
      />

      {searchOpen ? (
        <div className="border-b border-[#f0f0f5] bg-[#fafaf8] dark:border-[#282a36] dark:bg-[#14151c]">
          <div className="mx-auto flex max-w-[1140px] items-center gap-3 px-4 py-3 sm:px-6">
            <Search className="h-4 w-4 text-[#686b78]" />
            <input
              id="restaurants-search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for restaurants and food…"
              className="h-9 flex-1 bg-transparent text-sm font-medium focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="cursor-pointer text-xs font-semibold text-[#c24c00]"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search bar"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[#eaeae7] dark:hover:bg-[#23252f]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1140px] px-4 pb-10 pt-7 sm:px-6">
          {/* SECTION 1 — What's on your mind? (matches measured 21px heading + 34px arrows + borderless circular plates) */}
          <section>
            <div className="flex items-center justify-between gap-4">
              <h1 className="font-display text-[21px] font-bold leading-[1.2] tracking-[-0.02em]">
                What&apos;s on your mind?
              </h1>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={mindEdge === 'start'}
                  onClick={() => scrollLane(mindRef, -1)}
                  aria-label="Scroll categories left"
                  className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full bg-[#e2e2e7] text-[#3d4152] transition-opacity hover:bg-[#d4d4da] active:scale-[0.96] disabled:cursor-default disabled:opacity-45 dark:bg-[#23252f] dark:text-white"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  disabled={mindEdge === 'end'}
                  onClick={() => scrollLane(mindRef, 1)}
                  aria-label="Scroll categories right"
                  className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full bg-[#e2e2e7] text-[#3d4152] transition-opacity hover:bg-[#d4d4da] active:scale-[0.96] disabled:cursor-default disabled:opacity-45 dark:bg-[#23252f] dark:text-white"
                >
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>
            </div>

            <div
              ref={mindRef}
              onScroll={handleMindScroll}
              className="mt-5 flex gap-6 overflow-x-auto pb-2 [scrollbar-width:none]"
            >
              {STOREFRONT_CATEGORIES.map((cat) => {
                const selected = query.toLowerCase() === cat.query.toLowerCase();
                return (
                  <button
                    key={cat.label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setQuery(selected ? '' : cat.query)}
                    className="group flex w-[138px] shrink-0 cursor-pointer flex-col items-center gap-2.5 text-center"
                  >
                    <div
                      className={`h-[124px] w-[124px] overflow-hidden rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105 ${
                        selected ? 'ring-2 ring-[#fc8019] ring-offset-2' : ''
                      }`}
                    >
                      <img
                        src={cat.image}
                        alt={cat.label}
                        className={`h-full w-full object-cover ${
                          cat.label === 'Pizzas' ? 'scale-[1.32]' : ''
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[15px] leading-tight transition-colors ${
                        selected
                          ? 'font-bold text-[#c24c00]'
                          : 'font-medium text-[#52555e] group-hover:text-[#02060c] dark:text-[#b5b7c2]'
                      }`}
                    >
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="my-9 border-t border-[#f0f0f5] dark:border-[#282a36]" />

          {/* SECTION 2 — Top restaurant chains in Sonipat (exact 273×182 3:2 ratio, clean unobstructed photos + orange bar) */}
          <section>
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-[21px] font-bold leading-[1.2] tracking-[-0.02em]">
                Top restaurant chains in Sonipat
              </h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={chainEdge === 'start'}
                  onClick={() => scrollLane(chainRef, -1)}
                  aria-label="Scroll restaurant chains left"
                  className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full bg-[#e2e2e7] text-[#3d4152] transition-opacity hover:bg-[#d4d4da] active:scale-[0.96] disabled:cursor-default disabled:opacity-45 dark:bg-[#23252f] dark:text-white"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  disabled={chainEdge === 'end'}
                  onClick={() => scrollLane(chainRef, 1)}
                  aria-label="Scroll restaurant chains right"
                  className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full bg-[#e2e2e7] text-[#3d4152] transition-opacity hover:bg-[#d4d4da] active:scale-[0.96] disabled:cursor-default disabled:opacity-45 dark:bg-[#23252f] dark:text-white"
                >
                  <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                </button>
              </div>
            </div>

            <div
              ref={chainRef}
              onScroll={handleChainScroll}
              className="mt-5 flex gap-8 overflow-x-auto pb-4 [scrollbar-width:none]"
            >
              {STOREFRONT_RESTAURANTS.slice(0, 6).map((rest) => (
                <button
                  key={rest.slug}
                  type="button"
                  onClick={() => setActiveRest(rest)}
                  className="group w-[273px] shrink-0 cursor-pointer text-left transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:scale-[0.97]"
                >
                  <div className="relative aspect-[3/2] w-full overflow-hidden rounded-[16px] bg-[#f4f4f6]">
                    <img
                      src={rest.image}
                      alt={rest.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="mt-3 px-1">
                    <h3 className="font-display truncate text-[18px] font-bold leading-snug text-[#02060c] dark:text-white">
                      {rest.name}
                    </h3>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[16px] font-semibold text-[#02060c] dark:text-[#ededf0]">
                      <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#1b7f4b] text-white">
                        <Star className="h-2.5 w-2.5 fill-current" />
                      </span>
                      <span>{rest.rating}</span>
                      <span>•</span>
                      <span>{rest.deliveryMins}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[15px] text-[#676a6d] dark:text-[#9a9da8]">
                      {rest.cuisines.join(', ')}
                    </p>
                    <p className="truncate text-[15px] text-[#676a6d] dark:text-[#9a9da8]">
                      {rest.area}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-2 flex justify-center" aria-hidden="true">
              <div className="relative h-[4px] w-[48px] overflow-hidden rounded-full bg-[#e2e2e7] dark:bg-[#2a2c38]">
                <div
                  className="absolute top-0 h-full w-[16px] rounded-full bg-[#fc8019] transition-transform duration-150"
                  style={{ transform: `translateX(${scrollPct * 32}px)` }}
                />
              </div>
            </div>
          </section>

          <hr className="my-9 border-t border-[#f0f0f5] dark:border-[#282a36]" />

          {/* SECTION 3 — Restaurants with online food delivery in Sonipat + Filter pills + 4-col 3:2 grid */}
          <section ref={gridRef} className="scroll-mt-24">
            <h2 className="font-display text-[24px] font-extrabold leading-[1.15] tracking-[-0.025em]">
              Restaurants with online food delivery in Sonipat
            </h2>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                aria-expanded={searchOpen}
                onClick={() => setSearchOpen((v) => !v)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e2e2e7] bg-white px-3.5 text-[13px] font-semibold text-[#3d4152] shadow-[0_2px_6px_rgba(0,0,0,0.03)] transition-colors hover:border-[#02060c] dark:border-[#343644] dark:bg-[#181920] dark:text-[#ededf0]"
              >
                Filter
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  aria-expanded={sortOpen}
                  onClick={() => setSortOpen((v) => !v)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e2e2e7] bg-white px-3.5 text-[13px] font-semibold text-[#3d4152] shadow-[0_2px_6px_rgba(0,0,0,0.03)] transition-colors hover:border-[#02060c] dark:border-[#343644] dark:bg-[#181920] dark:text-[#ededf0]"
                >
                  {sortLabel[sortBy]}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {sortOpen ? (
                  <div className="absolute left-0 top-full z-20 mt-2 w-[190px] rounded-xl border border-[#e9e9eb] bg-white p-1.5 shadow-lg dark:border-[#282a36] dark:bg-[#181920]">
                    {(
                      [
                        ['relevance', 'Relevance (Default)'],
                        ['time', 'Delivery Time'],
                        ['rating', 'Rating: High to Low'],
                        ['cost', 'Cost: Low to High'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSortBy(key);
                          setSortOpen(false);
                        }}
                        className={`flex w-full cursor-pointer rounded-lg px-3 py-2 text-left text-xs font-semibold ${
                          sortBy === key
                            ? 'bg-[#fff2e6] text-[#9a4800]'
                            : 'hover:bg-[#f4f4f6] dark:hover:bg-[#23252f]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {[
                { active: fastDelivery, toggle: () => setFastDelivery((v) => !v), label: 'Fast Delivery' },
                { active: ratingHigh, toggle: () => setRatingHigh((v) => !v), label: 'Ratings 4.5+' },
                { active: vegOnly, toggle: () => setVegOnly((v) => !v), label: 'Pure Veg' },
                { active: offersOnly, toggle: () => setOffersOnly((v) => !v), label: 'Offers' },
                { active: under300, toggle: () => setUnder300((v) => !v), label: 'Less than Rs. 300' },
                { active: bulkOnly, toggle: () => setBulkOnly((v) => !v), label: 'CampusPulse Bulk' },
              ].map((pill) => (
                <button
                  key={pill.label}
                  type="button"
                  aria-pressed={pill.active}
                  onClick={pill.toggle}
                  className={`h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${
                    pill.active
                      ? 'border-[#02060c] bg-[#02060c] text-white dark:border-[#fc8019] dark:bg-[#fc8019]'
                      : 'border-[#e2e2e7] bg-white text-[#3d4152] shadow-[0_2px_6px_rgba(0,0,0,0.03)] hover:border-[#02060c] dark:border-[#343644] dark:bg-[#181920] dark:text-[#d5d7e0]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}

              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setFastDelivery(false);
                    setRatingHigh(false);
                    setVegOnly(false);
                    setUnder300(false);
                    setOffersOnly(false);
                    setBulkOnly(false);
                    setSortBy('relevance');
                  }}
                  className="cursor-pointer px-2 text-xs font-bold text-[#c24c00] hover:underline"
                >
                  Clear
                </button>
              ) : null}
            </div>

            {filtered.length === 0 ? (
              <div className="mt-10 rounded-2xl border border-dashed border-[#dcdce0] p-12 text-center text-sm text-[#686b78]">
                No restaurants matched your filters. Try clearing one or two filters.
              </div>
            ) : (
              <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {filtered.map((rest) => (
                  <button
                    key={rest.slug}
                    type="button"
                    onClick={() => setActiveRest(rest)}
                    className="group cursor-pointer text-left transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:scale-[0.97]"
                  >
                    <div className="relative aspect-[3/2] w-full overflow-hidden rounded-[16px] bg-[#f4f4f6]">
                      <img
                        src={rest.image}
                        alt={rest.name}
                        className="h-full w-full object-cover"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                      />
                      <span className="font-display absolute bottom-2 left-3 text-[17px] font-extrabold tracking-[-0.02em] text-white">
                        {rest.offer}
                      </span>
                    </div>
                    <div className="mt-3 px-1">
                      <h3 className="font-display truncate text-[17px] font-bold leading-snug text-[#02060c] dark:text-white">
                        {rest.name}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[15px] font-semibold text-[#02060c] dark:text-[#ededf0]">
                        <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#1b7f4b] text-white">
                          <Star className="h-2.5 w-2.5 fill-current" />
                        </span>
                        <span>{rest.rating}</span>
                        <span>•</span>
                        <span>{rest.deliveryMins}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[14px] text-[#676a6d] dark:text-[#9a9da8]">
                        {rest.cuisines.join(', ')}
                      </p>
                      <p className="truncate text-[14px] text-[#676a6d] dark:text-[#9a9da8]">
                        {rest.area}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* SECTION 4 — Bottom SEO Link Pill Grids (measured 1024px container matching swiggy.com/restaurants) */}
        <div className="mx-auto w-full max-w-[1024px] space-y-12 px-4 pb-16 pt-12 sm:px-6">
          <section>
            <h2 className="font-display text-[21px] font-bold tracking-[-0.02em]">
              Best Places to Eat Across Cities
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visibleCities.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    showToast('info', `Showing Rishihood University / Sonipat partner catalog for "${label}".`);
                    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="cursor-pointer truncate rounded-xl border border-[#e2e2e7] bg-white px-4 py-3 text-center text-[13px] font-semibold text-[#3d4152] transition-colors hover:border-[#02060c] hover:text-[#02060c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] dark:border-[#2a2c38] dark:bg-[#171820] dark:text-[#c7c9d4] dark:hover:border-[#fc8019]"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowMoreCities((v) => !v)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#e2e2e7] bg-white px-4 py-3 text-[13px] font-bold text-[#c24c00] transition-colors hover:border-[#fc8019] dark:border-[#2a2c38] dark:bg-[#171820] dark:text-[#fdba74]"
              >
                {showMoreCities ? (
                  <>
                    Show Less
                    <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Show More
                    <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </section>

          <section>
            <h2 className="font-display text-[21px] font-bold tracking-[-0.02em]">
              Best Cuisines Near Me
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {CUISINE_PILLS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => applyCuisineShortcut(item.query)}
                  className="cursor-pointer truncate rounded-xl border border-[#e2e2e7] bg-white px-4 py-3 text-center text-[13px] font-semibold text-[#3d4152] transition-colors hover:border-[#02060c] hover:text-[#02060c] dark:border-[#2a2c38] dark:bg-[#171820] dark:text-[#c7c9d4] dark:hover:border-[#fc8019]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-display text-[21px] font-bold tracking-[-0.02em]">
              Explore Every Restaurants Near Me
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:max-w-[560px]">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="cursor-pointer whitespace-nowrap rounded-xl border border-[#e2e2e7] bg-white px-4 py-3 text-center text-[13px] font-semibold text-[#3d4152] transition-colors hover:border-[#02060c] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] dark:border-[#2a2c38] dark:bg-[#171820] dark:text-[#c7c9d4]"
              >
                Explore Restaurants Near Me
              </button>
              <Link
                href="/campuspulse"
                className="whitespace-nowrap rounded-xl border border-[#fc8019]/40 bg-[#fff5eb] px-4 py-3 text-center text-[13px] font-bold text-[#9a4800] transition-colors hover:border-[#fc8019] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] dark:bg-[#2a1c0f] dark:text-[#fdba74]"
              >
                Explore CampusPulse Group Orders
              </Link>
            </div>
          </section>
        </div>

        {/* SECTION 5 — #F0F0F5 Strip matching Swiggy's app banner rhythm (honest hackathon CTA) */}
        <section className="border-t border-[#e2e2e7] bg-[#f0f0f5] dark:border-[#282a36] dark:bg-[#13141b]">
          <div className="mx-auto flex max-w-[1024px] flex-col items-start justify-between gap-5 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="font-display text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[#3d4152] dark:text-white">
                Planning food for a college event?
              </h2>
              <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">
                Switch into CampusPulse to unlock group volume pricing and QR gate pickup.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/order"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#02060c] px-5 text-sm font-bold text-white transition-colors hover:bg-[#23252f] dark:bg-[#fc8019] dark:hover:bg-[#e56d0c]"
              >
                <Sparkles className="h-4 w-4" />
                Join Live Batch
              </Link>
              <Link
                href="/campuspulse"
                className="inline-flex h-11 items-center rounded-xl border border-[#02060c]/20 bg-white px-5 text-sm font-bold text-[#02060c] transition-colors hover:border-[#02060c] dark:border-white/20 dark:bg-[#1b1c26] dark:text-white"
              >
                Explore CampusPulse
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Interactive Menu Drawer */}
      {activeRest ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={() => setActiveRest(null)}
        >
          <aside
            aria-label={`${activeRest.name} menu`}
            className="flex h-full w-full max-w-[460px] flex-col overflow-y-auto bg-white p-6 shadow-2xl dark:bg-[#181920]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#e9e9eb] pb-4 dark:border-[#282a36]">
              <div>
                <h2 className="font-display text-xl font-extrabold">{activeRest.name}</h2>
                <p className="mt-0.5 text-xs text-[#686b78] dark:text-[#9a9da8]">
                  {activeRest.cuisines.join(', ')} · {activeRest.deliveryMins} · {formatInr(activeRest.costForTwo)} for two
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRest(null)}
                aria-label="Close restaurant menu"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[#f2f2ef] dark:hover:bg-[#2a2c38]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeRest.groupOrderReady ? (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#fc8019]/30 bg-[#fff5eb] p-4 dark:bg-[#2a1c0f]">
                <div className="text-xs">
                  <div className="inline-flex items-center gap-1 font-bold text-[#9a4800] dark:text-[#fdba74]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Order as a college batch with CampusPulse
                  </div>
                  <div className="mt-0.5 text-[#5d6070] dark:text-[#c7c9d4]">
                    Unlock ₹125/meal at 150 locked orders + single-gate QR pickup.
                  </div>
                </div>
                <Link
                  href="/order"
                  className="shrink-0 rounded-full bg-[#fc8019] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#e56d0c]"
                >
                  Open
                </Link>
              </div>
            ) : null}

            <div className="mt-5 divide-y divide-[#e9e9eb] dark:divide-[#282a36]">
              {activeRest.featuredDishes.map((dish) => (
                <div key={dish.name} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <DietaryDot type={dish.isVeg ? 'veg' : 'non-veg'} label />
                    <div className="mt-1 text-sm font-bold">{dish.name}</div>
                    <div className="mt-0.5 text-xs font-semibold">{formatInr(dish.price)}</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#686b78] dark:text-[#9a9da8]">
                      {dish.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        'info',
                        `${dish.name} added to preview — open CampusPulse (/order) for real simulated checkout.`,
                      )
                    }
                    className="h-9 shrink-0 cursor-pointer rounded-lg border border-[#1b7f4b]/30 bg-white px-5 text-xs font-extrabold uppercase text-[#1b7f4b] shadow-sm transition-colors hover:bg-[#1b7f4b] hover:text-white active:scale-[0.97] dark:bg-[#122620]"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </aside>
        </div>
      ) : null}

      <StorefrontFooter />
    </div>
  );
};
