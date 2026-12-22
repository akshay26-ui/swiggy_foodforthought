'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  EventListResponseSchema,
  EventMenuResponseSchema,
  GetQuotesResponseSchema,
  PantryGroupResponseSchema,
  PantryGroupsListResponseSchema,
  PublicEventsListResponseSchema,
} from '@campuspulse/shared';
import { useQuery } from '@tanstack/react-query';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Clock, LogIn, MapPin, Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandMark, Button, DietaryDot, StatusChip } from '@/components/ui/primitives';
import { QrCanvas } from '@/components/ui/QrCanvas';
import { TierProgressBar } from '@/components/ui/TierProgressBar';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLiveProgress } from '@/components/providers/LiveSocketProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { SlicedLetters } from '@/components/motion/SlicedLetters';
import { CurtainLift } from '@/components/motion/CurtainLift';
import { CurtainPreloader } from '@/components/motion/CurtainPreloader';
import { SignatureFooter } from '@/components/motion/SignatureFooter';
import CountUp from '@/components/vendor/react-bits/CountUp';
import SpotlightCard from '@/components/vendor/react-bits/SpotlightCard';
import TearTicket from '@/components/vendor/react-bits/TearTicket';
import Magnet from '@/components/vendor/react-bits/Magnet';
import ClickSpark from '@/components/vendor/react-bits/ClickSpark';
import ScrollVelocity from '@/components/vendor/react-bits/ScrollVelocity';
import { apiRequest } from '@/lib/api-client';
import { DEFAULT_TIERS, formatInr, resolveMealImage } from '@/lib/media';

export const LandingClient: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const { dark, toggleDark, showToast } = useThemeToast();
  const [torn, setTorn] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const publicEventsQuery = useQuery({
    queryKey: ['public-events'],
    queryFn: ({ signal }) =>
      apiRequest('/public/events', {
        schema: PublicEventsListResponseSchema,
        token: null,
        signal,
      }),
  });

  const authEventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const publicEvent = publicEventsQuery.data?.events[0] ?? null;
  const authEvent = authEventsQuery.data?.events[0] ?? null;
  const activeEventId = authEvent?.id ?? publicEvent?.id ?? null;
  const activeShareToken = publicEvent?.shareToken ?? authEvent?.shareToken ?? null;

  const { progress, connectionState } = useLiveProgress({
    eventId: activeEventId,
    shareToken: activeShareToken,
  });

  const menuQuery = useQuery({
    queryKey: ['event-menu', activeEventId],
    enabled: Boolean(isAuthenticated && activeEventId),
    queryFn: ({ signal }) =>
      apiRequest(`/events/${activeEventId}/menu`, {
        schema: EventMenuResponseSchema,
        signal,
      }),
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

  const pantryGroupsQuery = useQuery({
    queryKey: ['pantry-groups'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/pantry/groups', {
        schema: PantryGroupsListResponseSchema,
        signal,
      }),
  });

  const firstGroupId = pantryGroupsQuery.data?.groups[0]?.id ?? null;
  const pantryDetailQuery = useQuery({
    queryKey: ['pantry-group', firstGroupId],
    enabled: Boolean(isAuthenticated && firstGroupId),
    queryFn: ({ signal }) =>
      apiRequest(`/pantry/${firstGroupId}`, {
        schema: PantryGroupResponseSchema,
        signal,
      }),
  });

  const eventName = authEvent?.name ?? publicEvent?.name ?? 'HackNight 2027';
  const eventVenue =
    authEvent?.venue ?? publicEvent?.venue ?? 'North Gate Auditorium, Rishihood University';
  const eventStatus = authEvent?.status ?? publicEvent?.status ?? null;
  const lockedCount = progress?.locked ?? authEvent?.lockedCount ?? publicEvent?.lockedCount ?? 0;
  const targetCount =
    progress?.target ?? authEvent?.targetParticipants ?? publicEvent?.targetParticipants ?? 150;
  const currentPrice =
    progress?.pricePerMeal ?? publicEvent?.pricePerMeal ?? DEFAULT_TIERS[0]?.pricePerMeal ?? 160;
  const nextTierAt = progress?.nextTierAt ?? publicEvent?.nextTierAt ?? 50;
  const nextTierPrice = progress?.nextTierPrice ?? publicEvent?.nextTierPrice ?? 150;

  const menuMeals = menuQuery.data?.items.slice(0, 4) ?? [];
  const quotes = quotesQuery.data?.quotes.slice(0, 4) ?? [];
  const acceptedQuote = quotes.find((q) => q.status === 'ACCEPTED') ?? quotes[0] ?? null;
  const lowStock = (pantryDetailQuery.data?.items ?? []).filter((item) => item.lowStock).slice(0, 4);

  const displayTiers = acceptedQuote?.tierPrices?.length
    ? [...acceptedQuote.tierPrices].sort((a, b) => a.minParticipants - b.minParticipants).slice(-3)
    : DEFAULT_TIERS.slice(1).map((t) => ({
        minParticipants: t.minParticipants,
        pricePerMeal: t.pricePerMeal,
      }));

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const w = window as typeof window & { __cpPreloaderDone?: boolean };
    let fallback: ReturnType<typeof setTimeout> | null = null;
    let onPreloaderDone: (() => void) | null = null;

    const ctx = gsap.context(() => {
      const playHeroReveal = () => {
        gsap.fromTo(
          '.hero-parallax',
          { scale: 1.2, y: -28 },
          {
            scale: 1,
            y: 0,
            duration: 1.15,
            ease: 'power3.out',
            overwrite: 'auto',
            onComplete: () => {
              gsap.fromTo(
                '.hero-parallax',
                { scale: 1, y: 0 },
                {
                  scale: 1.16,
                  y: 96,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: '.hero-stage',
                    start: 'top top',
                    end: 'bottom top',
                    scrub: 0.4,
                  },
                },
              );
            },
          },
        );

        gsap.fromTo(
          '.hero-copy-rise',
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.72,
            stagger: 0.08,
            delay: 0.12,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          },
        );
      };

      onPreloaderDone = () => playHeroReveal();

      if (w.__cpPreloaderDone) {
        playHeroReveal();
      } else {
        window.addEventListener('campuspulse:preloader-done', onPreloaderDone, { once: true });
        fallback = setTimeout(() => {
          if (onPreloaderDone) window.removeEventListener('campuspulse:preloader-done', onPreloaderDone);
          playHeroReveal();
        }, 1600);
      }

      gsap.utils.toArray<HTMLElement>('.from-left').forEach((el, idx) => {
        gsap.fromTo(
          el,
          { x: -64, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.78,
            delay: (idx % 2) * 0.08,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>('.from-right').forEach((el, idx) => {
        gsap.fromTo(
          el,
          { x: 64, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.78,
            delay: (idx % 2) * 0.08,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>('.img-emerge').forEach((el, idx) => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(14% 0% 0% 0%)', scale: 1.12 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            scale: 1,
            duration: 0.9,
            delay: (idx % 4) * 0.07,
            ease: 'power3.out',
            clearProps: 'transform,clipPath',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          },
        );
      });
    }, rootRef);

    return () => {
      if (fallback) clearTimeout(fallback);
      if (onPreloaderDone) window.removeEventListener('campuspulse:preloader-done', onPreloaderDone);
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  const previewCards = [
    { name: 'Paneer Thali', img: '/images/meal-thali.jpg', note: 'Paneer butter masala, dal tadka, jeera rice, 3 rotis', price: 140, veg: true },
    { name: 'Masala Dosa Combo', img: '/images/meal-dosa.jpg', note: 'Crisp masala dosa with sambar, coconut chutney & drink', price: 130, veg: true },
    { name: 'Paneer Biryani Combo', img: '/images/meal-biryani.jpg', note: 'Aromatic paneer biryani served with raita & gulab jamun', price: 170, veg: true },
    { name: 'Dal Makhani Combo', img: '/images/meal-jain.jpg', note: 'Slow-cooked dal makhani with 2 tandoori rotis & onions', price: 135, veg: true },
  ];

  return (
    <>
      <CurtainPreloader />
      <ClickSpark sparkColor="#fc8019" sparkSize={10} sparkRadius={22} sparkCount={8} duration={420}>
      <div
        id="top"
        ref={rootRef}
        className="min-h-[100dvh] overflow-x-clip bg-[#fafaf8] text-[#1e202d] dark:bg-[#0f1014] dark:text-[#ededf0]"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-[#fc8019] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>

        <div className="bg-[#14151c] text-white">
          <div className="mx-auto flex h-10 max-w-[1400px] items-center justify-between gap-4 px-4 text-xs sm:px-8">
            <div className="flex min-w-0 items-center gap-5">
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-medium text-white/90">
                <MapPin className="h-3.5 w-3.5 text-[#fc8019]" strokeWidth={1.75} />
                Rishihood University, Sonipat · North Gate
              </span>
              <span className="hidden items-center gap-1.5 whitespace-nowrap text-white/65 md:inline-flex">
                <Clock className="h-3.5 w-3.5 text-[#f3c334]" strokeWidth={1.75} />
                {eventName} · {connectionState === 'connected' ? 'Live sync connected' : 'Dinner batch · 8:45 PM'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 px-2.5 py-0.5 text-[11px] font-medium text-white/90 hover:border-[#fc8019]"
              >
                <LogIn className="h-3 w-3" />
                {user ? `${user.name.split(' ')[0]} · ${user.role}` : 'Sign in'}
              </Link>
              <button
                type="button"
                onClick={toggleDark}
                aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:border-[#fc8019]"
              >
                {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        <header className="sticky top-0 z-30 border-b border-[#eaeae7] bg-white/95 backdrop-blur-md dark:border-[#282a36] dark:bg-[#14151c]/95">
          <div className="mx-auto flex h-[80px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:h-[86px] sm:px-8">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="hidden rounded-full border border-[#e9e9eb] px-3 py-1 text-xs font-semibold text-[#5d6070] hover:border-[#fc8019] hover:text-[#fc8019] sm:inline-flex"
              >
                ← Swiggy
              </Link>
              <Link href="/campuspulse" className="flex items-center gap-2.5">
                <BrandMark size={30} />
                <span className="font-display text-[22px] font-bold tracking-[-0.03em] text-[#1e202d] dark:text-white">
                  CampusPulse
                </span>
              </Link>
            </div>

            <nav aria-label="Primary" className="hidden items-center gap-1 whitespace-nowrap lg:flex">
              <Link
                href="/order"
                className="rounded-full bg-[#fff2e6] px-4 py-1.5 text-sm font-medium text-[#9a4800] dark:bg-[#312010] dark:text-[#fc8019]"
              >
                Order Meal
              </Link>
              <Link href="/organiser" className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1e202d] hover:bg-[#f2f2ef] dark:text-[#ededf0] dark:hover:bg-[#23252f]">
                Organiser
              </Link>
              <Link href="/pulse-ai" className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1e202d] hover:bg-[#f2f2ef] dark:text-[#ededf0] dark:hover:bg-[#23252f]">
                PulseAI
              </Link>
              <Link href="/captain" className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1e202d] hover:bg-[#f2f2ef] dark:text-[#ededf0] dark:hover:bg-[#23252f]">
                Captain
              </Link>
              <Link href="/rescue-pantry" className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1e202d] hover:bg-[#f2f2ef] dark:text-[#ededf0] dark:hover:bg-[#23252f]">
                Pantry &amp; Rescue
              </Link>
            </nav>

            <Magnet padding={40} magnetStrength={4}>
              <Link
                href="/organiser"
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-[#1e202d] px-5 text-sm font-semibold text-[#1e202d] transition-colors hover:border-[#fc8019] hover:bg-[#fc8019] hover:text-white dark:border-[#ededf0] dark:text-[#ededf0]"
              >
                Create Event
              </Link>
            </Magnet>
          </div>
        </header>

        <main id="main-content">
          <section className="hero-stage relative flex min-h-[600px] w-full items-center justify-center overflow-hidden bg-[#f7f7f5] px-4 py-20 md:min-h-[680px]">
            <img
              src="/images/hero-flatlay.jpg"
              alt="Overhead flatlay of fresh ingredients, raita, roasted potato wedges, and paneer biryani framing the headline"
              className="hero-parallax pointer-events-none absolute inset-0 h-full w-full object-cover object-center will-change-transform"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.92)_0%,rgba(255,255,255,0.68)_35%,rgba(255,255,255,0)_64%)]"
            />
            <div className="relative z-10 mx-auto max-w-[600px] text-center">
              <h1 className="hero-copy-rise font-serif-accent text-5xl font-normal italic leading-[1.02] tracking-[-0.02em] text-[#1e202d] sm:text-7xl md:text-[84px]">
                Campus meals,
                <br />
                ordered together
              </h1>
              <p className="hero-copy-rise mx-auto mt-5 max-w-[440px] text-sm leading-relaxed text-[#4f5261] sm:text-base">
                Group ordering for college fests, hackathons, and hostels — with live volume pricing, single-gate QR pickup, and shared pantry refills.
              </p>
              <div className="hero-copy-rise mt-9 flex flex-wrap items-center justify-center gap-3.5">
                <Magnet padding={44} magnetStrength={3.5}>
                  <Link
                    href={activeShareToken ? `/order?share=${encodeURIComponent(activeShareToken)}` : '/order'}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#fc8019] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#e56d0c] active:scale-[0.97]"
                  >
                    Order a Meal
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </Link>
                </Magnet>
                <Link
                  href="/organiser"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-[#1e202d] bg-white/95 px-7 text-sm font-semibold text-[#1e202d] transition-colors hover:bg-[#1e202d] hover:text-white active:scale-[0.97]"
                >
                  Create an Event
                </Link>
              </div>
            </div>
          </section>

          <div className="overflow-hidden border-y border-[#eaeae7] bg-[#14151c] py-4 text-white dark:border-[#282a36]">
            <ScrollVelocity
              texts={[`${eventName} · ${acceptedQuote?.restaurantName ?? 'Spice Courtyard'} · Volume Pricing · Sealed Kraft Packs · Single-Gate QR Pickup`]}
              velocity={42}
              className="font-display text-lg font-semibold uppercase tracking-[0.06em] text-white/90 sm:text-xl"
              separator={<span className="mx-6 inline-block h-2 w-2 rounded-full bg-[#fc8019]" />}
              pauseOnHover
            />
          </div>

          <section className="mx-auto max-w-[1360px] px-4 py-20 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
              <CurtainLift
                curtainColor="#14151c"
                className="from-left rounded-[18px] border border-[#eaeae7] bg-white soft-elevation dark:border-[#282a36] dark:bg-[#181920]"
              >
                <img
                  src="/images/campus-batch.jpg"
                  alt="Sealed kraft campus meal boxes banded in pumpkin orange next to an insulated charcoal delivery bag"
                  className="aspect-[16/10] w-full object-cover"
                />
              </CurtainLift>

              <div className="from-right min-w-0 space-y-6">
                <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <StatusChip status={eventStatus ?? 'DRAFT'} />
                    {!eventStatus && !publicEventsQuery.isLoading ? (
                      <span className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                        Publish an event in Organiser to open live orders
                      </span>
                    ) : null}
                  </div>
                  <SlicedLetters
                    text={eventName}
                    as="h2"
                    trigger="scroll"
                    className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-5xl"
                  />
                  <p className="mt-2.5 text-sm text-[#5d6070] dark:text-[#9a9da8]">
                    {eventVenue} · {acceptedQuote?.restaurantName ?? '5 partner kitchens ready'}
                  </p>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-4 border-y border-[#eaeae7] py-5 dark:border-[#282a36]">
                  <div className="flex items-baseline gap-2">
                    <CountUp
                      to={lockedCount}
                      from={0}
                      trigger="load"
                      mode="roll"
                      easing="expo"
                      duration={0.9}
                      className="tabular font-mono text-5xl font-bold tracking-tight text-[#1e202d] dark:text-white"
                    />
                    <span className="text-lg font-medium text-[#5d6070] dark:text-[#9a9da8]">
                      / {targetCount} locked
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">Current group rate</div>
                    <div className="tabular font-display text-2xl font-bold text-[#fc8019]">
                      {formatInr(currentPrice)}/meal
                    </div>
                  </div>
                </div>

                <TierProgressBar
                  value={lockedCount}
                  max={targetCount}
                  label={
                    nextTierAt && nextTierPrice
                      ? `${Math.max(0, nextTierAt - lockedCount)} more orders unlock ${formatInr(nextTierPrice)}/meal`
                      : 'Best bulk tier unlocked'
                  }
                  valueLabel={`${Math.min(100, Math.round((lockedCount / Math.max(1, targetCount)) * 100))}%`}
                />

                <div className="grid grid-cols-3 gap-3 text-center">
                  {displayTiers.map((t) => {
                    const unlocked = lockedCount >= t.minParticipants;
                    return (
                      <div
                        key={t.minParticipants}
                        className={`rounded-[12px] border px-3 py-3 transition-transform duration-200 hover:-translate-y-0.5 ${
                          unlocked
                            ? 'border-[#fc8019]/45 bg-[#fff5eb] dark:border-[#fc8019]/50 dark:bg-[#2a1c0f]'
                            : 'border-[#eaeae7] bg-white dark:border-[#282a36] dark:bg-[#181920]'
                        }`}
                      >
                        <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">{t.minParticipants}+ meals</div>
                        <div className={`tabular font-display mt-0.5 text-lg font-bold ${unlocked ? 'text-[#fc8019]' : 'text-[#1e202d] dark:text-white'}`}>
                          {formatInr(t.pricePerMeal)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-3">
                  <Magnet padding={36} magnetStrength={4}>
                    <Link href="/order">
                      <Button variant="primary" size="lg">
                        Choose Your Meal
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </Magnet>
                  <Link href="/organiser">
                    <Button variant="secondary" size="lg">Manage Event</Button>
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section className="border-t border-[#eaeae7] bg-white py-20 dark:border-[#282a36] dark:bg-[#14151c]">
            <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <SlicedLetters
                    text={menuMeals.length > 0 ? 'Approved menu for tonight' : 'Sample menu from seeded kitchens'}
                    as="h2"
                    trigger="scroll"
                    className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
                  />
                  <p className="mt-2 text-sm text-[#5d6070] dark:text-[#9a9da8]">
                    {menuMeals.length > 0
                      ? 'Live approved meals loaded from the event database.'
                      : 'Sign in and approve a vendor quote in Organiser to lock the live event menu.'}
                  </p>
                </div>
                <Link href="/order" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#fc8019] hover:underline">
                  Open full menu <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {menuMeals.length > 0
                  ? menuMeals.map((meal, idx) => (
                      <div key={meal.mealId} className={idx < 2 ? 'from-left' : 'from-right'}>
                        <SpotlightCard
                          theme={dark ? 'dark' : 'light'}
                          spotlightColor="#fc8019"
                          intensity={0.22}
                          borderGlow={0.45}
                          className="flex h-full flex-col overflow-hidden rounded-[16px]"
                        >
                          <Link href="/order" className="group flex h-full flex-col">
                            <div className="overflow-hidden">
                              <img
                                src={resolveMealImage(meal.name, meal.isVeg)}
                                alt={meal.name}
                                className="img-emerge aspect-[4/3] w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                              />
                            </div>
                            <div className="flex flex-1 flex-col p-4">
                              <div className="flex items-center justify-between gap-2">
                                <DietaryDot type={meal.isVeg ? 'veg' : 'non-veg'} label />
                                <span className="tabular font-display text-sm font-bold">{formatInr(meal.price)}</span>
                              </div>
                              <h3 className="font-display mt-2 text-base font-bold text-[#1e202d] dark:text-white">{meal.name}</h3>
                              <p className="mt-1 flex-1 text-xs leading-relaxed text-[#5d6070] dark:text-[#9a9da8]">
                                {meal.description ?? 'Freshly packed sealed meal box.'}
                              </p>
                              <div className="perforated my-3" />
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span className="text-[#1b7f4b] dark:text-[#6ee7b7]">Approved for event</span>
                                <span className="font-normal text-[#5d6070] dark:text-[#9a9da8]">{meal.portion ?? 'Standard'}</span>
                              </div>
                            </div>
                          </Link>
                        </SpotlightCard>
                      </div>
                    ))
                  : previewCards.map((meal, idx) => (
                      <div key={meal.name} className={idx < 2 ? 'from-left' : 'from-right'}>
                        <SpotlightCard
                          theme={dark ? 'dark' : 'light'}
                          spotlightColor="#fc8019"
                          intensity={0.22}
                          borderGlow={0.45}
                          className="flex h-full flex-col overflow-hidden rounded-[16px]"
                        >
                          <Link href="/order" className="group flex h-full flex-col">
                            <div className="overflow-hidden">
                              <img
                                src={meal.img}
                                alt={meal.name}
                                className="img-emerge aspect-[4/3] w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                              />
                            </div>
                            <div className="flex flex-1 flex-col p-4">
                              <div className="flex items-center justify-between gap-2">
                                <DietaryDot type={meal.veg ? 'veg' : 'non-veg'} label />
                                <span className="tabular font-display text-sm font-bold">{formatInr(meal.price)}</span>
                              </div>
                              <h3 className="font-display mt-2 text-base font-bold text-[#1e202d] dark:text-white">{meal.name}</h3>
                              <p className="mt-1 flex-1 text-xs leading-relaxed text-[#5d6070] dark:text-[#9a9da8]">
                                {meal.note}
                              </p>
                              <div className="perforated my-3" />
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span className="text-[#5d6070] dark:text-[#9a9da8]">Catalog preview</span>
                                <span className="text-[#fc8019]">View menu →</span>
                              </div>
                            </div>
                          </Link>
                        </SpotlightCard>
                      </div>
                    ))}
              </div>
            </div>
          </section>

          <section className="mx-auto max-w-[1360px] px-4 py-20 sm:px-8">
            <div className="grid gap-12 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
              <div className="from-left min-w-0">
                <SlicedLetters
                  text="Partner kitchen bids"
                  as="h2"
                  trigger="scroll"
                  className="font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
                />
                <p className="mt-2.5 max-w-[54ch] text-sm leading-relaxed text-[#5d6070] dark:text-[#9a9da8]">
                  PulseAI compares capacity, packaging standards, and volume discounts side by side so organisers approve one clear offer.
                </p>

                <div className="panel mt-6 overflow-hidden">
                  {quotes.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#eaeae7] bg-[#fafaf8] text-xs font-medium text-[#5d6070] dark:border-[#282a36] dark:bg-[#14151c] dark:text-[#9a9da8]">
                            <th className="px-4 py-3">Kitchen</th>
                            <th className="px-3 py-3">50+</th>
                            <th className="px-3 py-3">100+</th>
                            <th className="px-3 py-3">150+</th>
                            <th className="px-4 py-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eaeae7] dark:divide-[#282a36]">
                          {quotes.map((q) => {
                            const getTierPrice = (min: number) =>
                              q.tierPrices.find((t) => t.minParticipants === min)?.pricePerMeal ??
                              q.tierPrices[0]?.pricePerMeal ??
                              0;
                            const isWinner = q.status === 'ACCEPTED';
                            return (
                              <tr key={q.id} className={isWinner ? 'bg-[#fff8f0] dark:bg-[#261a10]' : ''}>
                                <td className="px-4 py-3.5">
                                  <div className="flex items-center gap-2 font-semibold">
                                    {q.restaurantName}
                                    {isWinner ? (
                                      <span className="rounded-full bg-[#fc8019] px-2 py-0.5 text-[10px] font-semibold text-white">
                                        Selected
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                                    {q.details?.capacity ?? '—'} packs capacity · {q.label}
                                  </div>
                                </td>
                                <td className="tabular px-3 py-3.5 font-medium">{formatInr(getTierPrice(50))}</td>
                                <td className="tabular px-3 py-3.5 font-medium">{formatInr(getTierPrice(100))}</td>
                                <td className="tabular px-3 py-3.5 font-bold text-[#fc8019]">{formatInr(getTierPrice(150))}</td>
                                <td className="px-4 py-3.5 text-right">
                                  <StatusChip status={q.status} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-8 text-sm text-[#5d6070] dark:text-[#9a9da8]">
                      {isAuthenticated
                        ? 'Run PulseAI negotiation from Organiser or PulseAI Desk to load live simulated kitchen quotes.'
                        : 'Sign in as Organiser to run PulseAI RFQ negotiation and compare all 5 simulated partner kitchen bids.'}
                    </div>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/pulse-ai">
                    <Button variant="secondary">View PulseAI Scoring</Button>
                  </Link>
                  <Link href="/partner">
                    <Button variant="ghost">Partner Kitchen Portal →</Button>
                  </Link>
                </div>
              </div>

              <div className="from-right flex min-w-0 flex-col items-center">
                <div className="mb-4 text-center">
                  <h3 className="font-display text-lg font-bold">Single-use QR pickup pass</h3>
                  <p className="mt-1 text-xs text-[#5d6070] dark:text-[#9a9da8]">
                    Drag or press the perforated stub to tear on collection
                  </p>
                </div>

                <div className="mx-auto w-full max-w-[360px] py-2">
                  <TearTicket
                    orientation="horizontal"
                    width={344}
                    height={180}
                    stubSize={122}
                    radius={14}
                    holes={10}
                    torn={torn}
                    rotate={0}
                    className="mx-auto shrink-0"
                    onTear={() => {
                      setTorn(true);
                      showToast('success', 'Pass stub torn — sample preview only.');
                    }}
                    background={dark ? '#181920' : '#ffffff'}
                    stubBackground={dark ? '#261a10' : '#fff5eb'}
                    color={dark ? '#ededf0' : '#1e202d'}
                    border
                    borderColor={dark ? '#343644' : '#e3e3de'}
                    ariaLabel="CampusPulse single-use meal pickup ticket preview"
                    stub={
                      <div className="flex h-full flex-col items-center justify-center p-3 text-center">
                        <QrCanvas value="CP1.preview_pass.signed_on_server" size={88} />
                        <span className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-[#9a4800] dark:text-[#fc8019]">
                          {torn ? 'Collected' : 'Preview Pass'}
                        </span>
                      </div>
                    }
                  >
                    <div className="flex h-full flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#fc8019]">{eventName}</span>
                          <DietaryDot type="veg" />
                        </div>
                        <div className="font-display mt-2 text-lg font-bold leading-tight">Paneer Thali</div>
                        <div className="mt-1 text-xs text-[#5d6070] dark:text-[#9a9da8]">Signed HMAC token on issue</div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#5d6070] dark:text-[#9a9da8]">
                        <span>North Gate · 8:45 PM</span>
                        <span className="font-semibold text-[#1b7f4b]">{torn ? 'Used' : 'Valid'}</span>
                      </div>
                    </div>
                  </TearTicket>
                </div>

                <div className="mt-5 flex items-center gap-3">
                  {torn ? (
                    <Button size="sm" variant="secondary" onClick={() => setTorn(false)}>
                      Restore pass
                    </Button>
                  ) : null}
                  <Link href="/captain" className="text-xs font-semibold text-[#fc8019] hover:underline">
                    Open Captain QR Scanner →
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section className="border-t border-[#eaeae7] bg-white py-20 dark:border-[#282a36] dark:bg-[#14151c]">
            <div className="mx-auto grid max-w-[1360px] gap-8 px-4 sm:px-8 lg:grid-cols-2">
              <div className="from-left rounded-[18px] border border-[#0d7a5f]/25 bg-[#f2faf7] p-7 dark:border-[#0d7a5f]/40 dark:bg-[#0d1f1a]">
                <SlicedLetters
                  text="Hostel Pantry"
                  as="h2"
                  trigger="scroll"
                  className="font-display text-2xl font-bold text-[#0b4d3c] dark:text-[#6ee7b7] sm:text-3xl"
                />
                <p className="mt-2.5 text-sm text-[#35574d] dark:text-[#9cc7b8]">
                  Track shared shelf-stable essentials, record daily consumption, and trigger simulated Instamart refill baskets automatically when stock dips below reorder points.
                </p>
                {lowStock.length > 0 ? (
                  <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {lowStock.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-[10px] border border-[#0d7a5f]/15 bg-white px-3.5 py-2.5 text-xs dark:border-[#0d7a5f]/30 dark:bg-[#132922]"
                      >
                        <div>
                          <div className="font-semibold">{item.name}</div>
                          <div className="text-[#5d6070] dark:text-[#9a9da8]">
                            {item.quantity} {item.unit}
                          </div>
                        </div>
                        <span className="font-semibold text-[#c62828] dark:text-[#fca5a5]">Low</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 rounded-[10px] border border-[#0d7a5f]/20 bg-white/75 px-3.5 py-3 text-xs text-[#35574d] dark:bg-[#132922] dark:text-[#9cc7b8]">
                    {isAuthenticated
                      ? 'All pantry items are currently stocked above reorder points.'
                      : 'Sign in to inspect live stock levels and run Instamart refill suggestions.'}
                  </p>
                )}
                <div className="mt-6">
                  <Link href="/rescue-pantry">
                    <Button variant="instamart">Open Campus Pantry</Button>
                  </Link>
                </div>
              </div>

              <div className="from-right panel flex flex-col justify-between p-7">
                <div>
                  <SlicedLetters
                    text="Rescue Rack"
                    as="h2"
                    trigger="scroll"
                    className="font-display text-2xl font-bold sm:text-3xl"
                  />
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5d6070] dark:text-[#9a9da8]">
                    Unclaimed meals pass a 5-point safety verification aligned with FSSAI surplus recovery gates before any claim unlocks.
                  </p>
                  <div className="mt-5 grid gap-2.5 text-sm sm:grid-cols-2">
                    {[
                      'Unserved food only',
                      'Unopened packaging',
                      'Safe time-temp window',
                      'Sealed, labelled & in shelf life',
                    ].map((rule) => (
                      <div key={rule} className="flex items-center gap-2 rounded-[10px] bg-[#fafaf8] px-3 py-2.5 dark:bg-[#23252f]">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-[#1b7f4b]" />
                        <span className="text-xs font-medium">{rule}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-6">
                  <Link href="/rescue-pantry">
                    <Button variant="secondary">Review Surplus Recovery</Button>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>

        <SignatureFooter />
      </div>
      </ClickSpark>
    </>
  );
};
