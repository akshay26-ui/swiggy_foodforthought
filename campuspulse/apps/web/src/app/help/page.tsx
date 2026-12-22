import React from 'react';
import Link from 'next/link';
import { HelpCircle } from 'lucide-react';
import { StorefrontFooter } from '@/components/storefront/StorefrontFooter';
import { SwiggyNavbar } from '@/components/storefront/SwiggyNavbar';

const SIMULATIONS = [
  ['PulseAI vendor bids', 'SIMULATED_VENDOR_BIDS', '5 seeded restaurants return structured bids locally; no real restaurant receives an RFQ.'],
  ['Payments & refunds', 'SIMULATED_PAYMENT', 'Supports SUCCESS, FAIL, TIMEOUT scenarios with Idempotency-Key replay protection; no real money moves.'],
  ['Swiggy batch order & delivery', 'SIMULATED_SWIGGY', 'Auto-order creates an externalRef and steps PLACED → IN_TRANSIT → DELIVERED_TO_CAMPUS (~15s/step).'],
  ['Instamart refill checkout', 'SIMULATED_INSTAMART', 'Generates a simulated cart confirmation for low-stock Hostel Pantry items; no real grocery order is placed.'],
  ['Rescue Rack', 'DEMO ONLY', 'Tracks 5-point FSSAI safety evaluation, claim, and disposal states inside PostgreSQL; no food is sold or donated.'],
];

export default function HelpPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-[#1e202d] dark:bg-[#0f1014] dark:text-[#ededf0]">
      <SwiggyNavbar variant="surface" />
      <main className="mx-auto w-full max-w-[1000px] flex-1 space-y-10 px-4 py-12 sm:px-8">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#fff2e6] px-3 py-1 text-xs font-bold text-[#9a4800]">
            <HelpCircle className="h-3.5 w-3.5" />
            Help &amp; Transparency
          </div>
          <h1 className="font-display mt-3 text-3xl font-extrabold tracking-[-0.025em]">
            How this Hackathon Concept works
          </h1>
          <p className="mt-2 text-sm text-[#5d6070] dark:text-[#9a9da8]">
            This project is an independent prototype built for a Swiggy Hackathon. Authentication, PostgreSQL state, pricing tiers, Socket.IO live sync, and HMAC QR verification run on real backend services, while external partner integrations are clearly simulated.
          </p>
        </div>

        <section className="overflow-hidden rounded-2xl border border-[#e9e9eb] dark:border-[#282a36]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e9e9eb] bg-[#fafaf8] text-xs font-bold text-[#5d6070] dark:border-[#282a36] dark:bg-[#181920] dark:text-[#9a9da8]">
                  <th className="px-4 py-3">Integration</th>
                  <th className="px-4 py-3">Flag</th>
                  <th className="px-4 py-3">Behaviour</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9e9eb] text-xs dark:divide-[#282a36]">
                {SIMULATIONS.map(([name, flag, desc]) => (
                  <tr key={name}>
                    <td className="px-4 py-3.5 font-bold">{name}</td>
                    <td className="px-4 py-3.5 font-mono text-[11px] font-semibold text-[#fc8019]">{flag}</td>
                    <td className="px-4 py-3.5 text-[#5d6070] dark:text-[#b5b7c2]">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="rounded-2xl border border-[#e9e9eb] bg-[#fafaf8] p-6 text-sm dark:border-[#282a36] dark:bg-[#181920]">
          <h2 className="font-display text-base font-bold">Seeded sign-in accounts (password: <code className="font-mono text-[#fc8019]">demo1234</code>)</h2>
          <p className="mt-2 text-xs text-[#5d6070] dark:text-[#9a9da8]">
            Use <Link href="/login" className="font-bold text-[#fc8019] hover:underline">Sign In</Link> to switch between Organiser, Student 01/02, Captain 1, Pantry Manager, and Admin.
          </p>
        </div>
      </main>
      <StorefrontFooter />
    </div>
  );
}
