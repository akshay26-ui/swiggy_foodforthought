'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { UserRole } from '@campuspulse/shared';
import {
  AlertCircle,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserPlus,
  UserRound,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { getErrorMessage } from '@/lib/api-client';
import { DEMO_ACCOUNTS, type SeededAccount } from '@/lib/demo-accounts';

interface AuthGateProps {
  allowedRoles?: UserRole[];
  title: string;
  description?: string;
}

const ROLE_ICON: Record<UserRole, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  STUDENT: UserRound,
  ORGANISER: UserCog,
  CAPTAIN: UserCheck,
  PANTRY_MANAGER: UtensilsCrossed,
  ADMIN: ShieldCheck,
  VENDOR: Users,
};

const ROLE_DISPLAY: Record<UserRole, { label: string; caption: string }> = {
  STUDENT: { label: 'Student', caption: 'Meal & QR pass' },
  ORGANISER: { label: 'Organiser', caption: 'Events & deals' },
  CAPTAIN: { label: 'Captain', caption: 'Gate QR scanner' },
  PANTRY_MANAGER: { label: 'Pantry Manager', caption: 'Stock & refills' },
  ADMIN: { label: 'Admin', caption: 'Batch controls' },
  VENDOR: { label: 'Partner', caption: 'Kitchen bids' },
};

type GateCard =
  | { kind: 'account'; acct: SeededAccount; label: string; caption: string }
  | {
      kind: 'link';
      key: string;
      label: string;
      caption: string;
      href: string;
      highlight?: boolean;
      icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    };

const softTile =
  'group relative flex aspect-square w-full cursor-pointer flex-col items-center justify-center rounded-[24px] border border-[#f4c79d] bg-gradient-to-b from-[#fff5ea] to-[#ffe6cc] p-4 text-center text-[#1e202d] shadow-[0_1px_2px_rgba(30,32,45,0.03),0_14px_30px_-18px_rgba(252,128,25,0.34)] transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-1 hover:border-[#fc8019] hover:shadow-[0_2px_4px_rgba(30,32,45,0.04),0_22px_40px_-18px_rgba(252,128,25,0.48)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fc8019] focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#fc8019]/25 dark:from-[#261c14] dark:to-[#1f1711] dark:text-white dark:hover:border-[#fc8019]/75';

const registerTile =
  'group relative flex aspect-square w-full cursor-pointer flex-col items-center justify-center rounded-[24px] border border-[#fc8019] bg-gradient-to-br from-[#ffa654] to-[#fc8019] p-4 text-center text-[#1e202d] shadow-[inset_0_1px_0_rgba(255,255,255,0.48),0_18px_38px_-14px_rgba(252,128,25,0.52)] transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-1 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_24px_46px_-14px_rgba(252,128,25,0.62)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e202d] focus-visible:ring-offset-2 active:scale-[0.98]';

export const AuthGate: React.FC<AuthGateProps> = ({ allowedRoles, title }) => {
  const { user, login } = useAuth();
  const { showToast } = useThemeToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep one clean card per role so duplicate seeded test users (e.g. student01/student02) stay in /login.
  const uniqueByRole: SeededAccount[] = [];
  const seenRoles = new Set<UserRole>();
  const orderedSource = allowedRoles?.length
    ? [...DEMO_ACCOUNTS]
        .filter((a) => allowedRoles.includes(a.role))
        .sort((a, b) => allowedRoles.indexOf(a.role) - allowedRoles.indexOf(b.role))
    : DEMO_ACCOUNTS;

  for (const acct of orderedSource) {
    if (seenRoles.has(acct.role)) continue;
    seenRoles.add(acct.role);
    uniqueByRole.push(acct);
  }

  const accountCards: GateCard[] = uniqueByRole.slice(0, 4).map((acct) => ({
    kind: 'account',
    acct,
    label: ROLE_DISPLAY[acct.role].label,
    caption: ROLE_DISPLAY[acct.role].caption,
  }));

  const allRolesLink: GateCard = {
    kind: 'link',
    key: 'all-accounts',
    label: 'All Roles',
    caption: 'Switch account',
    href: '/login',
    icon: Users,
  };

  const registerLink: GateCard = {
    kind: 'link',
    key: 'create-account',
    label: 'Register',
    caption: 'Create account',
    href: '/login?mode=register',
    highlight: true,
    icon: UserPlus,
  };

  const cards: GateCard[] =
    accountCards.length >= 4
      ? accountCards
      : accountCards.length === 3
        ? [...accountCards, registerLink]
        : [...accountCards, allRolesLink, registerLink].slice(0, 4);

  const hasRegisterCard = cards.some((c) => c.kind === 'link' && c.highlight);
  const hasAllRolesCard = cards.some((c) => c.kind === 'link' && c.key === 'all-accounts');

  const handleQuickLogin = async (acct: SeededAccount) => {
    setError(null);
    setBusy(acct.email);
    try {
      const authed = await login({ email: acct.email, password: acct.password });
      showToast('success', `Signed in as ${authed.name} (${authed.role}).`);
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      showToast('error', msg);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      aria-label={title}
      className="mx-auto flex min-h-[calc(100dvh-220px)] w-full max-w-[680px] flex-col items-center justify-center"
    >
      <header className="flex flex-col items-center text-center">
        <h1 className="font-display text-balance text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#1e202d] sm:text-[32px] dark:text-white">
          {title}
        </h1>
        <p className="mt-2 text-sm font-medium text-[#5d6070] dark:text-[#9a9da8]">
          Choose a role below to continue.
        </p>
        {user ? (
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#e5b3b3] bg-[#fff5f5] px-3.5 py-1.5 text-xs font-medium text-[#8e1b1b] dark:border-[#6e2a2a] dark:bg-[#2a1212] dark:text-[#fca5a5]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Signed in as <strong>{user.name}</strong> ({user.role}).
            </span>
          </div>
        ) : null}
      </header>

      {error ? (
        <div
          role="alert"
          className="mt-5 flex w-full max-w-[468px] items-start gap-2.5 rounded-2xl border border-[#e5b3b3] bg-[#fff5f5] px-4 py-3 text-left text-xs leading-relaxed text-[#8e1b1b] dark:border-[#6e2a2a] dark:bg-[#2a1212] dark:text-[#fca5a5]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="mt-6 grid w-full max-w-[408px] grid-cols-2 gap-4">
        {cards.map((card) => {
          if (card.kind === 'link') {
            const Icon = card.icon;
            const isRegister = Boolean(card.highlight);
            return (
              <Link
                key={card.key}
                href={card.href}
                className={isRegister ? registerTile : softTile}
              >
                <span
                  className={`flex h-[64px] w-[64px] items-center justify-center rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06] sm:h-[68px] sm:w-[68px] ${
                    isRegister
                      ? 'text-[#d95800] shadow-[0_10px_24px_-8px_rgba(30,32,45,0.22)]'
                      : 'text-[#fc8019] shadow-[0_8px_22px_-8px_rgba(229,109,12,0.32)] ring-1 ring-[#fc8019]/15 dark:bg-[#312317] dark:text-[#ff9f4d] dark:ring-[#fc8019]/25'
                  }`}
                >
                  <Icon className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={1.7} />
                </span>

                <div className="mt-3.5">
                  <div
                    className={`font-display text-[16px] font-bold leading-snug tracking-[-0.02em] sm:text-[17px] ${
                      isRegister ? 'text-[#1e202d]' : 'text-[#1e202d] dark:text-white'
                    }`}
                  >
                    {card.label}
                  </div>
                  <div
                    className={`mt-0.5 text-[12px] font-medium ${
                      isRegister ? 'text-[#361b04]' : 'text-[#704622] dark:text-[#d8b493]'
                    }`}
                  >
                    {card.caption}
                  </div>
                </div>
              </Link>
            );
          }

          const { acct, label, caption } = card;
          const Icon = ROLE_ICON[acct.role] ?? UserRound;
          const isLoading = busy === acct.email;
          return (
            <button
              key={acct.email}
              type="button"
              disabled={busy !== null}
              onClick={() => void handleQuickLogin(acct)}
              className={softTile}
            >
              <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-white text-[#fc8019] shadow-[0_8px_22px_-8px_rgba(229,109,12,0.32)] ring-1 ring-[#fc8019]/15 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06] sm:h-[68px] sm:w-[68px] dark:bg-[#312317] dark:text-[#ff9f4d] dark:ring-[#fc8019]/25">
                {isLoading ? (
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-[#fc8019] border-t-transparent" />
                ) : (
                  <Icon className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={1.7} />
                )}
              </span>

              <div className="mt-3.5">
                <div className="font-display text-[16px] font-bold leading-snug tracking-[-0.02em] text-[#1e202d] sm:text-[17px] dark:text-white">
                  {label}
                </div>
                <div className="mt-0.5 text-[12px] font-medium text-[#704622] dark:text-[#d8b493]">
                  {caption}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {!hasRegisterCard || !hasAllRolesCard ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
          {!hasRegisterCard ? (
            <Link
              href="/login?mode=register"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#fc8019] px-5 text-xs font-bold text-[#1e202d] shadow-[0_10px_24px_-12px_rgba(252,128,25,0.65)] transition-[transform,background-color] duration-150 hover:bg-[#ff9438] active:scale-[0.98]"
            >
              <UserPlus className="h-4 w-4" strokeWidth={2} />
              <span>Register new account</span>
            </Link>
          ) : null}
          {!hasAllRolesCard ? (
            <Link
              href="/login"
              className="text-xs font-semibold text-[#5d6070] underline-offset-4 transition-colors hover:text-[#1e202d] hover:underline dark:text-[#9a9da8] dark:hover:text-white"
            >
              All accounts
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};
