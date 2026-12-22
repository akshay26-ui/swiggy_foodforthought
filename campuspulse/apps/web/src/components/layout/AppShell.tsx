'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  DeadlineCheckJobResultSchema,
  DemoFastForwardResponseSchema,
  DemoResetResponseSchema,
  EventListResponseSchema,
} from '@campuspulse/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { LogIn, LogOut, Moon, RotateCcw, SlidersHorizontal, Sun, X } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { BrandMark, Button, StatusChip } from '@/components/ui/primitives';
import { RouteMotion } from '@/components/motion/RouteMotion';
import ClickSpark from '@/components/vendor/react-bits/ClickSpark';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import { DEMO_ACCOUNTS } from '@/lib/demo-accounts';

const NAV_ITEMS = [
  { label: 'Order Meal', href: '/order' },
  { label: 'Organiser', href: '/organiser' },
  { label: 'PulseAI', href: '/pulse-ai' },
  { label: 'Captain', href: '/captain' },
  { label: 'Partners', href: '/partner' },
  { label: 'Pantry & Rescue', href: '/rescue-pantry' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, login, logout } = useAuth();
  const { dark, toggleDark, showToast } = useThemeToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ['events', user?.id ?? 'anon'],
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest('/events', { schema: EventListResponseSchema, signal }),
  });

  const activeEvent = eventsQuery.data?.events[0] ?? null;

  const runAdminAction = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
      await queryClient.invalidateQueries();
    } catch (err) {
      showToast('error', getErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#fafaf8] text-[#282c3f] dark:bg-[#121214] dark:text-[#ededf0]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-[#fc8019] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#eaeae7] bg-white/95 backdrop-blur-md dark:border-[#2a2c38] dark:bg-[#17171b]/95">
        <div className="mx-auto flex min-h-[72px] max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden rounded-full border border-[#e9e9eb] px-2.5 py-1 text-xs font-semibold text-[#5d6070] hover:border-[#fc8019] hover:text-[#fc8019] sm:inline-flex"
            >
              ← Swiggy
            </Link>
            <Link href="/campuspulse" className="flex items-center gap-2.5">
              <BrandMark size={28} />
              <span className="font-display text-[20px] font-bold tracking-tight text-[#1e202d] dark:text-white">
                CampusPulse
              </span>
            </Link>

            {activeEvent ? (
              <div className="hidden items-center gap-2 border-l border-[#eaeae7] pl-4 dark:border-[#2a2c38] xl:flex">
                <span className="text-sm font-semibold">{activeEvent.name}</span>
                <StatusChip status={activeEvent.status} />
                <span className="tabular font-mono text-xs text-[#5d6070] dark:text-[#9a9da8]">
                  {activeEvent.lockedCount}/{activeEvent.targetParticipants}
                </span>
              </div>
            ) : null}
          </div>

          <nav aria-label="Workspace navigation" className="flex flex-wrap items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => router.push(item.href)}
                  className={`relative shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                    active
                      ? 'text-[#9a4800] dark:text-[#fc8019]'
                      : 'text-[#5d6070] hover:text-[#282c3f] dark:text-[#9a9da8] dark:hover:text-white'
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="nav-active-capsule"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 -z-10 rounded-full bg-[#fff2e6] dark:bg-[#312010]"
                    />
                  ) : null}
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="hidden items-center gap-1.5 rounded-full border border-[#eaeae7] bg-[#fafaf8] px-3 py-1 text-xs font-medium text-[#282c3f] hover:border-[#fc8019] dark:border-[#343644] dark:bg-[#23252f] dark:text-[#ededf0] sm:inline-flex"
                  title="Switch signed-in account"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1b7f4b]" />
                  <span>{user.name.split(' ')[0]}</span>
                  <span className="font-mono text-[10px] text-[#fc8019]">{user.role}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    showToast('info', 'Signed out.');
                  }}
                  aria-label="Sign out"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#eaeae7] bg-white text-[#282c3f] transition-colors hover:border-[#c62828] hover:text-[#c62828] dark:border-[#343644] dark:bg-[#1b1b1f] dark:text-[#ededf0]"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            ) : (
              <Link href="/login">
                <Button size="sm" variant="secondary">
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in
                </Button>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleDark}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#eaeae7] bg-white text-[#282c3f] transition-colors hover:border-[#fc8019] dark:border-[#343644] dark:bg-[#1b1b1f] dark:text-[#ededf0]"
            >
              {dark ? <Sun className="h-4 w-4" strokeWidth={1.75} /> : <Moon className="h-4 w-4" strokeWidth={1.75} />}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 sm:px-8">
        <ClickSpark sparkColor="#fc8019" sparkSize={9} sparkRadius={20} sparkCount={7} duration={380}>
          <RouteMotion>{children}</RouteMotion>
        </ClickSpark>
      </main>

      <footer className="border-t border-white/10 bg-[#0b0c0e] py-6 text-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-white/60 sm:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span>© 2027 CampusPulse · Rishihood University, Sonipat</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-white/85 hover:text-[#fc8019]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Environment Controls
            </button>
            <Link href="/login" className="font-medium text-white/65 hover:text-[#fc8019]">
              Switch role
            </Link>
          </div>
        </div>
      </footer>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            aria-label="Environment Controls"
            className="flex h-full w-full max-w-[380px] flex-col overflow-y-auto bg-white p-6 soft-elevation dark:bg-[#1b1b1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#eaeae7] pb-4 dark:border-[#2a2c38]">
              <div>
                <h2 className="text-base font-semibold">Environment Controls</h2>
                <p className="text-xs text-[#5d6070] dark:text-[#9a9da8]">
                  Connected to real Express + PostgreSQL API
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close environment controls"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[#f2f2ef] dark:hover:bg-[#2a2c38]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#5d6070] dark:text-[#9a9da8]">
                  Quick Sign In (Real JWT Auth)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <Button
                      key={acct.email}
                      size="sm"
                      variant={user?.email === acct.email ? 'primary' : 'secondary'}
                      loading={busyAction === acct.email}
                      onClick={() =>
                        void runAdminAction(acct.email, async () => {
                          const signedIn = await login({
                            email: acct.email,
                            password: acct.password,
                          });
                          showToast('success', `Signed in as ${signedIn.name} (${signedIn.role}).`);
                        })
                      }
                    >
                      {acct.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#eaeae7] pt-4 dark:border-[#2a2c38]">
                <p className="text-xs font-semibold text-[#5d6070] dark:text-[#9a9da8]">
                  Admin Batch Controls {user?.role === 'ADMIN' ? '' : '(Requires Admin role)'}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={user?.role !== 'ADMIN' || !activeEvent}
                    loading={busyAction === 'ff-94'}
                    onClick={() =>
                      void runAdminAction('ff-94', async () => {
                        const res = await apiRequest('/admin/demo/fast-forward', {
                          method: 'POST',
                          body: { eventId: activeEvent?.id, targetLockedCount: 94 },
                          schema: DemoFastForwardResponseSchema,
                        });
                        showToast('success', `Fast-forwarded to ${res.lockedCount} locked (${res.tierName}).`);
                      })
                    }
                  >
                    Fast-forward 94
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={user?.role !== 'ADMIN' || !activeEvent}
                    loading={busyAction === 'ff-150'}
                    onClick={() =>
                      void runAdminAction('ff-150', async () => {
                        const res = await apiRequest('/admin/demo/fast-forward', {
                          method: 'POST',
                          body: { eventId: activeEvent?.id, targetLockedCount: 150 },
                          schema: DemoFastForwardResponseSchema,
                        });
                        showToast(
                          'success',
                          res.batchTriggered
                            ? `Reached 150 — auto-order ${res.batchKey ?? ''} placed!`
                            : `Locked count: ${res.lockedCount} (${res.eventStatus}).`,
                        );
                      })
                    }
                  >
                    Fill to 150
                  </Button>
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  disabled={user?.role !== 'ADMIN'}
                  loading={busyAction === 'deadline'}
                  onClick={() =>
                    void runAdminAction('deadline', async () => {
                      const res = await apiRequest('/admin/jobs/run-deadline-check', {
                        method: 'POST',
                        schema: DeadlineCheckJobResultSchema,
                      });
                      showToast(
                        'info',
                        `Deadline job processed ${res.processedCount} event(s).`,
                      );
                    })
                  }
                >
                  Run deadline &amp; refund check
                </Button>

                <Button
                  size="sm"
                  variant="danger"
                  className="w-full"
                  disabled={user?.role !== 'ADMIN'}
                  loading={busyAction === 'reset'}
                  onClick={() =>
                    void runAdminAction('reset', async () => {
                      const res = await apiRequest('/admin/demo/reset', {
                        method: 'POST',
                        schema: DemoResetResponseSchema,
                      });
                      setDrawerOpen(false);
                      showToast('success', res.message);
                    })
                  }
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset HackNight 2027 to DRAFT
                </Button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
};
