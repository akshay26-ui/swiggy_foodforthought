'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DemoResetResponseSchema } from '@campuspulse/shared';
import { useQueryClient } from '@tanstack/react-query';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { apiRequest, getErrorMessage } from '@/lib/api-client';

const PAYMENTS = ['UPI', 'RuPay', 'Visa', 'Mastercard', 'NetBanking', 'Wallet'];

export const SignatureFooter: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useThemeToast();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [resetting, setResetting] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !bannerRef.current || !imgRef.current) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        imgRef.current,
        { scale: 1.2, y: -36 },
        {
          scale: 1.02,
          y: 28,
          ease: 'none',
          scrollTrigger: {
            trigger: bannerRef.current,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.45,
          },
        },
      );
    }, bannerRef);

    return () => ctx.revert();
  }, []);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      showToast('error', 'Enter a valid campus email address.');
      return;
    }
    setSubscribed(true);
    setEmail('');
    showToast('success', 'Preference saved locally for Rishihood University meal drops (simulated).');
  };

  const handleReset = async () => {
    if (user?.role !== 'ADMIN') {
      showToast('warn', 'Sign in as Admin on /login to reset the backend database.');
      return;
    }
    setResetting(true);
    try {
      const res = await apiRequest('/admin/demo/reset', {
        method: 'POST',
        schema: DemoResetResponseSchema,
      });
      await queryClient.invalidateQueries();
      showToast('success', res.message);
    } catch (err) {
      showToast('error', getErrorMessage(err, 'Could not reset environment.'));
    } finally {
      setResetting(false);
    }
  };

  return (
    <footer className="relative bg-white text-[#f5f3ee] dark:bg-[#14151c]">
      <div className="relative overflow-hidden bg-[#141517]">
        <svg
          viewBox="0 0 1440 86"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none relative z-10 -mb-px block h-[46px] w-full sm:h-[72px] md:h-[86px]"
        >
          <path d="M0,0 L1440,0 L1440,86 Q720,-42 0,86 Z" className="fill-white dark:fill-[#14151c]" />
        </svg>

        <div
          ref={bannerRef}
          className="relative flex min-h-[290px] w-full flex-col items-center justify-center overflow-hidden px-4 pb-20 pt-8 text-center sm:min-h-[340px] sm:pb-24"
        >
          <img
            ref={imgRef}
            src="/images/footer-spices.jpg"
            alt="Fresh garlic, green curry leaves, red chili slices, and peppercorns arranged along the bottom of a dark matte slate surface"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom will-change-transform"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(20,21,23,0.92)_0%,rgba(20,21,23,0.72)_48%,rgba(20,21,23,0.18)_100%)]"
          />

          <div className="relative z-10 mx-auto max-w-[560px]">
            <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl md:text-[42px]">
              Subscribe for meal drops
            </h2>
            <p className="mt-2.5 text-sm text-white/70 sm:text-[15px]">
              Get notified when group menus open and bulk pricing tiers unlock at Rishihood University.
            </p>

            <form
              onSubmit={handleSubscribe}
              className="mx-auto mt-7 flex max-w-[440px] items-center rounded-full bg-white p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
            >
              <label htmlFor="footer-email" className="sr-only">
                Email address
              </label>
              <input
                id="footer-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (subscribed) setSubscribed(false);
                }}
                placeholder="Enter your email address"
                className="h-10 min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-[#1e202d] placeholder:text-[#7c7f8e] focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 shrink-0 cursor-pointer rounded-full bg-[#fc8019] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#e56d0c] active:scale-[0.97]"
              >
                {subscribed ? 'Subscribed' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="border-t border-white/[0.08] bg-[#141517]">
        <div className="mx-auto grid max-w-[1360px] divide-y divide-white/[0.08] px-4 sm:px-8 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="py-8 md:pr-8">
            <div className="text-xs font-semibold text-[#fc8019]">Contact us</div>
            <div className="mt-2 space-y-1 text-sm font-medium text-white/90">
              <div>E : hello@campuspulse.in</div>
              <div>P : +91 130 225 5500</div>
            </div>
          </div>
          <div className="py-8 md:px-8">
            <div className="text-xs font-semibold text-[#fc8019]">Campus address</div>
            <div className="mt-2 space-y-1 text-sm font-medium text-white/90">
              <div>Rishihood University, NH-44</div>
              <div>Sonipat, Haryana 131021</div>
            </div>
          </div>
          <div className="py-8 md:pl-8">
            <div className="text-xs font-semibold text-[#fc8019]">Pickup desk hours</div>
            <div className="mt-2 space-y-1 text-sm font-medium text-white/90">
              <div>Monday – Sunday</div>
              <div>7:30 AM – 10:30 PM</div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/[0.08] bg-[#141517]">
        <div className="mx-auto grid max-w-[1360px] gap-10 px-4 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div>
            <h3 className="text-xs font-semibold text-[#fc8019]">Platform:</h3>
            <ul className="mt-3.5 space-y-2 text-xs text-white/60">
              <li><Link href="/order" className="transition-colors hover:text-white">Approved Menu</Link></li>
              <li><Link href="/organiser" className="transition-colors hover:text-white">Organiser Desk</Link></li>
              <li><Link href="/pulse-ai" className="transition-colors hover:text-white">PulseAI Deal Desk</Link></li>
              <li><Link href="/captain" className="transition-colors hover:text-white">Captain QR Scanner</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#fc8019]">Campus:</h3>
            <ul className="mt-3.5 space-y-2 text-xs text-white/60">
              <li><Link href="/partner" className="transition-colors hover:text-white">Partner Kitchens</Link></li>
              <li><Link href="/rescue-pantry" className="transition-colors hover:text-white">Hostel Pantry</Link></li>
              <li><Link href="/rescue-pantry" className="transition-colors hover:text-white">Rescue Rack (FSSAI)</Link></li>
              <li>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleReset()}
                  className="cursor-pointer transition-colors hover:text-[#fc8019] disabled:opacity-50"
                >
                  {resetting ? 'Resetting…' : 'Reset environment (Admin)'}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#fc8019]">Account:</h3>
            <ul className="mt-3.5 space-y-2 text-xs text-white/60">
              <li><Link href="/login" className="transition-colors hover:text-white">Sign in / Switch role</Link></li>
              <li><a href="#top" className="transition-colors hover:text-white">Back to top</a></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#fc8019]">Accepted payments (simulated):</h3>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {PAYMENTS.map((p) => (
                <span
                  key={p}
                  className="inline-flex h-7 items-center rounded-[5px] border border-white/15 bg-white px-2.5 text-[11px] font-bold tracking-tight text-[#1e202d]"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-[#0b0c0e]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[11px] text-white/45 sm:px-8">
          <span>© 2027 CampusPulse</span>
          <span>Rishihood University, Sonipat · Payments, vendor bids, delivery &amp; Instamart checkout are simulated</span>
        </div>
      </div>
    </footer>
  );
};
