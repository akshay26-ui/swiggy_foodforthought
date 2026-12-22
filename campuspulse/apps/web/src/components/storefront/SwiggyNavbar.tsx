'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BadgePercent,
  Briefcase,
  ChevronDown,
  HelpCircle,
  Menu,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { SwiggyConceptMark } from './SwiggyBrand';

interface SwiggyNavbarProps {
  variant?: 'hero' | 'surface';
  onSearchToggle?: () => void;
}

const LOCATIONS = [
  { label: 'Rishihood University', sub: 'NH-44, Sonipat, Haryana' },
  { label: 'Sector 14', sub: 'Sonipat, Haryana' },
  { label: 'Atlas Road', sub: 'Sonipat, Haryana' },
  { label: 'Kundli Gate Road', sub: 'Sonipat, Haryana' },
];

export const SwiggyNavbar: React.FC<SwiggyNavbarProps> = ({
  variant = 'surface',
  onSearchToggle,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [selectedLoc, setSelectedLoc] = useState(LOCATIONS[0]!);

  const isHero = variant === 'hero';
  const textBase = isHero ? 'text-white' : 'text-[#02060c] dark:text-[#ededf0]';
  const linkColor = isHero
    ? 'text-white/95 hover:text-white'
    : 'text-[#3d4152] hover:text-[#fc8019] dark:text-[#c7c9d4] dark:hover:text-[#fc8019]';

  const handleSearchClick = () => {
    if (pathname === '/restaurants' && onSearchToggle) {
      onSearchToggle();
      return;
    }
    router.push('/restaurants?focus=search');
  };

  return (
    <header
      className={
        isHero
          ? 'relative z-30 w-full bg-transparent'
          : 'sticky top-0 z-30 bg-white shadow-[0_15px_40px_-20px_rgba(40,44,63,0.15)] dark:border-b dark:border-[#282a36] dark:bg-[#14151c]'
      }
    >
      <div className="mx-auto flex h-[80px] max-w-[1260px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Swiggy mark + compact underlined location dropdown (matches Swiggy exactly) */}
        <div className="relative flex min-w-0 items-center gap-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]">
            <SwiggyConceptMark size={isHero ? 38 : 34} inverted={isHero} />
            {isHero ? (
              <span className={`font-display text-[22px] font-extrabold tracking-[-0.03em] ${textBase}`}>
                Swiggy
              </span>
            ) : null}
          </Link>

          {!isHero ? (
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setLocOpen((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#3d4152] transition-colors hover:text-[#fc8019] dark:text-[#ededf0]"
              >
                <span className="border-b-2 border-[#02060c] pb-0.5 text-[14px] font-bold text-[#02060c] hover:border-[#fc8019] hover:text-[#fc8019] dark:border-white dark:text-white">
                  {selectedLoc.label === 'Rishihood University' ? 'Other' : selectedLoc.label}
                </span>
                <span className="max-w-[190px] truncate text-[13px] font-normal text-[#686b78] dark:text-[#9a9da8]">
                  {selectedLoc.label}, Sonipat
                </span>
                <ChevronDown className="h-4 w-4 text-[#fc8019]" strokeWidth={2.2} />
              </button>

              {locOpen ? (
                <div className="absolute left-0 top-full z-40 mt-3 w-[270px] rounded-2xl border border-[#e9e9eb] bg-white p-2 shadow-[0_16px_40px_rgba(0,0,0,0.12)] dark:border-[#282a36] dark:bg-[#181920]">
                  {LOCATIONS.map((loc) => (
                    <button
                      key={loc.label}
                      type="button"
                      onClick={() => {
                        setSelectedLoc(loc);
                        setLocOpen(false);
                      }}
                      className="flex w-full cursor-pointer flex-col items-start rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#fff2e6] dark:hover:bg-[#2a1c0f]"
                    >
                      <span className="text-xs font-bold">{loc.label}</span>
                      <span className="text-[11px] text-[#686b78] dark:text-[#9a9da8]">{loc.sub}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Right: Single balanced row matching real Swiggy + CampusPulse tab */}
        <nav aria-label="Storefront navigation" className="hidden items-center gap-7 lg:flex xl:gap-9">
          <Link
            href="/corporate"
            className={`inline-flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold transition-colors ${linkColor}`}
          >
            <Briefcase className="h-[18px] w-[18px]" strokeWidth={1.7} />
            Swiggy Corporate
          </Link>

          <Link
            href="/campuspulse"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[15px] font-semibold transition-colors ${
              isHero
                ? 'rounded-full bg-white px-4 py-1.5 text-[14px] font-bold text-[#c24c00] shadow-sm transition-transform hover:-translate-y-0.5 active:scale-[0.97]'
                : 'text-[#c24c00] hover:text-[#9a3d00] dark:text-[#fdba74] dark:hover:text-[#fc8019]'
            }`}
          >
            <Sparkles className="h-[16px] w-[16px]" strokeWidth={2} />
            <span>CampusPulse</span>
            <span
              className={
                isHero
                  ? 'ml-0.5 inline-flex items-center rounded-full bg-[#fc8019] px-1.5 py-[3px] text-[9px] font-extrabold uppercase leading-none tracking-wide text-white'
                  : 'ml-0.5 -translate-y-1.5 text-[9px] font-extrabold uppercase leading-none tracking-wider text-[#b84a00] dark:text-[#fdba74]'
              }
            >
              New
            </span>
          </Link>

          <button
            type="button"
            onClick={handleSearchClick}
            className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-[15px] font-semibold transition-colors ${linkColor}`}
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.7} />
            Search
          </button>

          <Link
            href="/offers"
            className={`inline-flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold transition-colors ${linkColor}`}
          >
            <BadgePercent className="h-[18px] w-[18px]" strokeWidth={1.7} />
            <span>Offers</span>
            <span
              className={
                isHero
                  ? 'inline-flex -translate-y-1 items-center rounded-full bg-white/25 px-1.5 py-[3px] text-[9px] font-extrabold uppercase leading-none tracking-wide text-white'
                  : '-ml-1 -translate-y-1.5 text-[9px] font-extrabold uppercase leading-none tracking-wider text-[#b84a00] dark:text-[#fdba74]'
              }
            >
              New
            </span>
          </Link>

          <Link
            href="/help"
            className={`inline-flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold transition-colors ${linkColor}`}
          >
            <HelpCircle className="h-[18px] w-[18px]" strokeWidth={1.7} />
            Help
          </Link>

          <Link
            href="/login"
            className={
              isHero
                ? 'inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#111216] px-5 py-2.5 text-[14px] font-bold text-white transition-colors hover:bg-[#23252f]'
                : `inline-flex items-center gap-2 whitespace-nowrap text-[15px] font-semibold transition-colors ${linkColor}`
            }
          >
            <User className="h-[18px] w-[18px]" strokeWidth={1.7} />
            {user ? user.name.split(' ')[0] : 'Sign In'}
          </Link>
        </nav>

        {/* Mobile bar */}
        <div className="flex items-center gap-2 lg:hidden">
          <Link
            href="/campuspulse"
            className={
              isHero
                ? 'inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#fc8019]'
                : 'inline-flex items-center gap-1 rounded-full bg-[#fff2e6] px-3 py-1.5 text-xs font-bold text-[#9a4800]'
            }
          >
            <Sparkles className="h-3 w-3" />
            CampusPulse
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg ${textBase}`}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-[#e9e9eb] bg-white px-4 py-4 text-[#1e202d] shadow-lg lg:hidden dark:border-[#282a36] dark:bg-[#181920] dark:text-[#ededf0]">
          <div className="flex flex-col gap-1 text-sm font-semibold">
            <Link href="/restaurants" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#fff2e6]">
              Food Delivery (Restaurants)
            </Link>
            <Link href="/instamart" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#f2faf7]">
              Instamart (Grocery)
            </Link>
            <Link href="/campuspulse" onClick={() => setMobileOpen(false)} className="rounded-lg bg-[#fff2e6] px-3 py-2.5 text-[#9a4800]">
              CampusPulse — Group Orders
            </Link>
            <Link href="/corporate" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#f4f4f2]">
              Swiggy Corporate
            </Link>
            <Link href="/offers" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#f4f4f2]">
              Offers
            </Link>
            <Link href="/help" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#f4f4f2]">
              Help
            </Link>
            <Link href="/login" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-[#f4f4f2]">
              {user ? `${user.name} (${user.role})` : 'Sign In'}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
};
