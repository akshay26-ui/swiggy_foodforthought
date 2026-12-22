'use client';

import React from 'react';
import Link from 'next/link';
import { StorefrontDisclaimer, SwiggyConceptMark } from './SwiggyBrand';

export const StorefrontFooter: React.FC = () => (
  <footer className="border-t border-[#e9e9eb] bg-[#f0f0f5] text-[#1e202d] dark:border-[#282a36] dark:bg-[#0d0e13] dark:text-[#ededf0]">
    <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-8">
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-3">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <SwiggyConceptMark size={36} />
            <span className="font-display text-xl font-extrabold tracking-[-0.03em]">
              Swiggy
            </span>
          </Link>
          <p className="text-xs text-[#686b78] dark:text-[#9a9da8]">
            © 2027 Hackathon Concept
          </p>
          <p className="text-xs text-[#686b78] dark:text-[#9a9da8]">
            Rishihood University, NH-44<br />
            Sonipat, Haryana 131021
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold">Platform</h3>
          <ul className="mt-3 space-y-2 text-xs text-[#5d6070] dark:text-[#9a9da8]">
            <li><Link href="/restaurants" className="hover:text-[#fc8019]">Food Delivery</Link></li>
            <li><Link href="/instamart" className="hover:text-[#0d7a5f]">Instamart</Link></li>
            <li><Link href="/campuspulse" className="font-semibold text-[#fc8019] hover:underline">CampusPulse (Group Orders)</Link></li>
            <li><Link href="/corporate" className="hover:text-[#fc8019]">Swiggy Corporate</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold">CampusPulse Flows</h3>
          <ul className="mt-3 space-y-2 text-xs text-[#5d6070] dark:text-[#9a9da8]">
            <li><Link href="/order" className="hover:text-[#fc8019]">Order Meal</Link></li>
            <li><Link href="/organiser" className="hover:text-[#fc8019]">Organiser Desk</Link></li>
            <li><Link href="/pulse-ai" className="hover:text-[#fc8019]">PulseAI Deals</Link></li>
            <li><Link href="/captain" className="hover:text-[#fc8019]">Captain QR Scanner</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold">Explore</h3>
          <ul className="mt-3 space-y-2 text-xs text-[#5d6070] dark:text-[#9a9da8]">
            <li><Link href="/offers" className="hover:text-[#fc8019]">Offers</Link></li>
            <li><Link href="/partner" className="hover:text-[#fc8019]">Partner Kitchens</Link></li>
            <li><Link href="/rescue-pantry" className="hover:text-[#fc8019]">Rescue &amp; Pantry</Link></li>
            <li><Link href="/help" className="hover:text-[#fc8019]">Help &amp; FAQ</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold">Account</h3>
          <ul className="mt-3 space-y-2 text-xs text-[#5d6070] dark:text-[#9a9da8]">
            <li><Link href="/login" className="hover:text-[#fc8019]">Sign In / Register</Link></li>
            <li><Link href="/campuspulse" className="hover:text-[#fc8019]">HackNight 2027</Link></li>
          </ul>
        </div>
      </div>

      <div className="mt-10 border-t border-[#dcdce3] pt-6 dark:border-[#282a36]">
        <StorefrontDisclaimer />
      </div>
    </div>
  </footer>
);
