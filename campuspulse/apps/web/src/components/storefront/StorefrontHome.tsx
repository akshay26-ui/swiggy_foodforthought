'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Clock,
  MapPin,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  INSTAMART_CATALOG,
  STOREFRONT_CATEGORIES,
  STOREFRONT_RESTAURANTS,
} from '@/data/storefront-catalog';
import { formatInr } from '@/lib/media';
import { StorefrontFooter } from './StorefrontFooter';
import { SwiggyNavbar } from './SwiggyNavbar';

export const StorefrontHome: React.FC = () => {
  const router = useRouter();
  const [location, setLocation] = useState('Rishihood University, Sonipat');
  const [query, setQuery] = useState('');
  const categoryRef = useRef<HTMLDivElement>(null);
  const chainRef = useRef<HTMLDivElement>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/restaurants?q=${encodeURIComponent(q)}` : '/restaurants');
  };

  const scrollLane = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    ref.current?.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <div className="min-h-[100dvh] bg-white text-[#1e202d] dark:bg-[#0f1014] dark:text-[#ededf0]">
      {/* Swiggy Signature Pumpkin Orange Hero */}
      <section className="relative overflow-hidden bg-[#fc8019] pb-16">
        <SwiggyNavbar variant="hero" />

        {/* Decorative left & right editorial food images seamlessly blended into orange hero */}
        <img
          src="/images/swiggy-hero-left.jpg"
          alt="Fresh tomatoes, mint leaves, limes, and sauce bowl on orange backdrop"
          className="pointer-events-none absolute -left-8 bottom-0 hidden w-[300px] object-contain opacity-95 [mask-image:linear-gradient(to_right,black_68%,transparent_100%)] lg:block xl:left-0 xl:w-[340px]"
        />
        <img
          src="/images/swiggy-hero-right.jpg"
          alt="Indian rice bowl with paneer tikka, mint chutney, and samosas on orange backdrop"
          className="pointer-events-none absolute -right-14 bottom-0 hidden w-[300px] object-contain opacity-95 [mask-image:linear-gradient(to_left,black_82%,transparent_100%)] lg:block xl:-right-8 xl:w-[330px]"
        />

        <div className="relative z-10 mx-auto max-w-[1100px] px-4 pt-8 text-center sm:px-8 sm:pt-12">
          <h1 className="font-display mx-auto max-w-[780px] text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl md:text-[56px]">
            Order food &amp; groceries.
            <br />
            Discover best restaurants. Swiggy it!
          </h1>

          {/* Location + Search Row */}
          <form
            onSubmit={handleSearch}
            className="mx-auto mt-8 flex max-w-[820px] flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="hero-location" className="flex h-[56px] flex-1 items-center gap-2 rounded-2xl bg-white px-4 text-left shadow-[0_8px_24px_rgba(0,0,0,0.08)] sm:max-w-[310px]">
              <MapPin className="h-5 w-5 shrink-0 text-[#fc8019]" strokeWidth={2.2} />
              <span className="sr-only">Delivery location</span>
              <input
                id="hero-location"
                name="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Enter your delivery location"
                className="w-full bg-transparent text-sm font-semibold text-[#1e202d] placeholder:text-[#686b78] focus:outline-none"
              />
              <ChevronDown className="h-4 w-4 shrink-0 text-[#686b78]" />
            </label>

            <label htmlFor="hero-search" className="flex h-[56px] flex-[1.5] items-center gap-2 rounded-2xl bg-white px-4 text-left shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
              <span className="sr-only">Search for restaurant, item or more</span>
              <input
                id="hero-search"
                name="q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for restaurant, item or more"
                className="w-full bg-transparent text-sm font-medium text-[#1e202d] placeholder:text-[#686b78] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search restaurants"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#3d4152] transition-colors hover:bg-[#fff2e6] hover:text-[#fc8019]"
              >
                <Search className="h-5 w-5" strokeWidth={2} />
              </button>
            </label>
          </form>

          {/* The Two Signature Service Cards: Food Delivery & Instamart */}
          <div className="mx-auto mt-10 grid max-w-[820px] gap-5 sm:grid-cols-2">
            {/* Card 1: Food Delivery */}
            <Link
              href="/restaurants"
              className="group relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[26px] bg-white p-6 text-left shadow-[0_14px_34px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:-translate-y-1 sm:min-h-[285px]"
            >
              <div className="relative z-10 max-w-[210px]">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-[#282c3f] sm:text-[26px]">
                  Food Delivery
                </h2>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#686b78]">
                  From Restaurants
                </p>
                <span className="mt-3 inline-flex items-center rounded-full bg-[#fff0e5] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#e55a00]">
                  Upto 60% Off
                </span>
              </div>

              <div className="relative z-10 mt-6 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#fc8019] text-white transition-transform duration-200 group-hover:translate-x-1">
                <ArrowRight className="h-5 w-5" strokeWidth={2.4} />
              </div>

              <img
                src="/images/swiggy-food-card.jpg"
                alt="Restaurant biryani, butter paneer, and naan meal"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right-bottom transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </Link>

            {/* Card 2: Instamart */}
            <Link
              href="/instamart"
              className="group relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[26px] bg-white p-6 text-left shadow-[0_14px_34px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:-translate-y-1 sm:min-h-[285px]"
            >
              <div className="relative z-10 max-w-[210px]">
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-[#282c3f] sm:text-[26px]">
                  Instamart
                </h2>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#686b78]">
                  Instant Grocery
                </p>
                <span className="mt-3 inline-flex items-center rounded-full bg-[#e6f6f1] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[#0d7a5f]">
                  10 Mins Delivery
                </span>
              </div>

              <div className="relative z-10 mt-6 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#fc8019] text-white transition-transform duration-200 group-hover:translate-x-1">
                <ArrowRight className="h-5 w-5" strokeWidth={2.4} />
              </div>

              <img
                src="/images/swiggy-instamart-card.jpg"
                alt="Fresh grocery basket with greens, milk, bread, and pantry snacks"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right-bottom transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* Integrated CampusPulse Feature Spotlight Strip */}
      <section className="border-b border-[#e9e9eb] bg-[#fff8f2] dark:border-[#282a36] dark:bg-[#1a1510]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fc8019] text-white">
              <Sparkles className="h-5 w-5" strokeWidth={2} />
            </span>
            <div>
              <div className="font-display text-sm font-bold text-[#1e202d] dark:text-white sm:text-base">
                CampusPulse — Group Event Ordering for Colleges
              </div>
              <div className="text-xs text-[#5d6070] dark:text-[#b5b7c2]">
                Bulk deals negotiated by PulseAI, live tier unlock down to ₹125/meal, single-gate QR pickup &amp; hostel pantry refills.
              </div>
            </div>
          </div>

          <Link
            href="/campuspulse"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#fc8019] px-5 text-sm font-bold text-white transition-colors hover:bg-[#e56d0c]"
          >
            Open CampusPulse
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Category Carousel — Order our best food options */}
      <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em]">
            What&apos;s on your mind?
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => scrollLane(categoryRef, -1)}
              aria-label="Scroll categories left"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f0f0f5] text-[#282c3f] transition-colors hover:bg-[#e2e2e9] dark:bg-[#23252f] dark:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollLane(categoryRef, 1)}
              aria-label="Scroll categories right"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f0f0f5] text-[#282c3f] transition-colors hover:bg-[#e2e2e9] dark:bg-[#23252f] dark:text-white"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={categoryRef}
          className="flex gap-6 overflow-x-auto pb-2 [scrollbar-width:none]"
        >
          {STOREFRONT_CATEGORIES.map((cat) => (
            <Link
              key={cat.label}
              href={`/restaurants?q=${encodeURIComponent(cat.query)}`}
              className="group flex w-[132px] shrink-0 flex-col items-center gap-2.5 text-center"
            >
              <div className="h-[112px] w-[112px] overflow-hidden rounded-full border border-[#e9e9eb] bg-[#fafaf8] transition-transform duration-200 group-hover:scale-105 dark:border-[#282a36]">
                <img
                  src={cat.image}
                  alt={cat.label}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-sm font-semibold text-[#3d4152] group-hover:text-[#fc8019] dark:text-[#d5d7e0]">
                {cat.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Top Restaurant Chains Lane */}
      <section className="border-t border-[#e9e9eb] dark:border-[#282a36]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em]">
              Top restaurant chains near Rishihood University
            </h2>
            <div className="flex items-center gap-2">
              <Link
                href="/restaurants"
                className="mr-2 hidden text-sm font-bold text-[#fc8019] hover:underline sm:inline"
              >
                See all →
              </Link>
              <button
                type="button"
                onClick={() => scrollLane(chainRef, -1)}
                aria-label="Scroll restaurants left"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f0f0f5] text-[#282c3f] transition-colors hover:bg-[#e2e2e9] dark:bg-[#23252f] dark:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollLane(chainRef, 1)}
                aria-label="Scroll restaurants right"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f0f0f5] text-[#282c3f] transition-colors hover:bg-[#e2e2e9] dark:bg-[#23252f] dark:text-white"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={chainRef}
            className="flex gap-6 overflow-x-auto pb-3 [scrollbar-width:none]"
          >
            {STOREFRONT_RESTAURANTS.map((rest) => (
              <Link
                key={rest.slug}
                href={`/restaurants?restaurant=${encodeURIComponent(rest.slug)}`}
                className="group w-[268px] shrink-0"
              >
                <div className="relative h-[176px] w-full overflow-hidden rounded-[18px] bg-[#f4f4f6]">
                  <img
                    src={rest.image}
                    alt={rest.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
                  />
                  <span className="font-display absolute bottom-3 left-3.5 text-base font-extrabold tracking-tight text-white">
                    {rest.offer}
                  </span>
                </div>
                <div className="mt-3 px-0.5">
                  <h3 className="font-display truncate text-base font-bold">{rest.name}</h3>
                  <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#282c3f] dark:text-[#ededf0]">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1b7f4b] text-white">
                      <Star className="h-2.5 w-2.5 fill-current" />
                    </span>
                    <span>{rest.rating.toFixed(1)}</span>
                    <span>•</span>
                    <Clock className="h-3.5 w-3.5 text-[#686b78]" />
                    <span>{rest.deliveryMins}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#686b78] dark:text-[#9a9da8]">
                    {rest.cuisines.join(', ')}
                  </p>
                  <p className="truncate text-xs text-[#686b78] dark:text-[#9a9da8]">
                    {rest.area}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Shop Groceries on Instamart Preview Lane */}
      <section className="border-t border-[#e9e9eb] bg-[#f7fbf9] dark:border-[#282a36] dark:bg-[#0d1915]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.025em] text-[#0b4d3c] dark:text-[#6ee7b7]">
              Shop groceries on Instamart
            </h2>
            <Link
              href="/instamart"
              className="text-sm font-bold text-[#0d7a5f] hover:underline dark:text-[#6ee7b7]"
            >
              Open Instamart →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {INSTAMART_CATALOG.map((item) => (
              <Link
                key={item.name}
                href="/instamart"
                className="group flex flex-col overflow-hidden rounded-[16px] border border-[#d6ebe3] bg-white p-3 transition-transform hover:-translate-y-0.5 dark:border-[#1c3d32] dark:bg-[#122620]"
              >
                <div className="aspect-square overflow-hidden rounded-[12px] bg-[#f2faf7]">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <span className="mt-2.5 text-[10px] font-bold uppercase tracking-wide text-[#0d7a5f] dark:text-[#6ee7b7]">
                  {item.eta}
                </span>
                <div className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug">{item.name}</div>
                <div className="mt-0.5 text-[11px] text-[#686b78] dark:text-[#9cc7b8]">{item.pack}</div>
                <div className="mt-2 flex items-baseline gap-1.5 text-xs">
                  <span className="font-bold">{formatInr(item.price)}</span>
                  <span className="text-[11px] text-[#686b78] line-through">{formatInr(item.mrp)}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <StorefrontFooter />
    </div>
  );
};
