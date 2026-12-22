import React from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, QrCode, ShieldCheck, Sparkles } from 'lucide-react';
import { StorefrontFooter } from '@/components/storefront/StorefrontFooter';
import { SwiggyNavbar } from '@/components/storefront/SwiggyNavbar';

export default function CorporatePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-[#1e202d] dark:bg-[#0f1014] dark:text-[#ededf0]">
      <SwiggyNavbar variant="surface" />
      <main className="mx-auto w-full max-w-[1160px] flex-1 space-y-12 px-4 py-14 sm:px-8">
        <div className="max-w-[720px]">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff2e6] px-3 py-1 text-xs font-bold text-[#9a4800]">
            <Building2 className="h-3.5 w-3.5" />
            Swiggy Corporate × CampusPulse
          </div>
          <h1 className="font-display mt-4 text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
            From office lunches to 500-student hackathons
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#5d6070] dark:text-[#b5b7c2]">
            CampusPulse extends the Swiggy storefront concept for colleges, clubs, and corporate teams — combining PulseAI RFQ deal comparison, prepaid participant pools, single-gate HMAC QR distribution, and FSSAI-gated surplus recovery.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/organiser"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#fc8019] px-6 text-sm font-bold text-white hover:bg-[#e56d0c]"
            >
              Launch Organiser Desk
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/campuspulse"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#1e202d] px-6 text-sm font-bold hover:bg-[#1e202d] hover:text-white dark:border-[#ededf0]"
            >
              Explore CampusPulse
            </Link>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: Sparkles, title: 'PulseAI Deal Desk', body: 'Structured RFQ negotiation compares 5 simulated partner kitchens across price, capacity, menu fit, and fulfilment risk.' },
            { icon: QrCode, title: 'Zero Gate Chaos', body: 'Each locked order receives a single-use HMAC-signed QR pass scanned by an assigned Campus Captain with CSV reconciliation.' },
            { icon: ShieldCheck, title: 'Rescue Rack & Pantry', body: 'Unclaimed meals pass a 5-point FSSAI safety checklist while shelf-stable surplus integrates with Hostel Pantry Instamart refills.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-[#e9e9eb] p-6 dark:border-[#282a36] dark:bg-[#181920]">
              <item.icon className="h-6 w-6 text-[#fc8019]" strokeWidth={1.9} />
              <h2 className="font-display mt-4 text-lg font-bold">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5d6070] dark:text-[#9a9da8]">{item.body}</p>
            </div>
          ))}
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
