'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Crown,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Package,
  QrCode,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { BrandMark, Button, StatusChip } from '@/components/ui/primitives';
import SpotlightCard from '@/components/vendor/react-bits/SpotlightCard';
import ClickSpark from '@/components/vendor/react-bits/ClickSpark';
import { getErrorMessage } from '@/lib/api-client';
import { DEMO_ACCOUNTS } from '@/lib/demo-accounts';

const ROLE_REDIRECT: Record<string, string> = {
  ORGANISER: '/organiser',
  STUDENT: '/order',
  CAPTAIN: '/captain',
  PANTRY_MANAGER: '/rescue-pantry',
  ADMIN: '/organiser',
  VENDOR: '/partner',
};

const ROLE_ICON: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  ORGANISER: Crown,
  STUDENT: GraduationCap,
  CAPTAIN: QrCode,
  PANTRY_MANAGER: Package,
  ADMIN: ShieldCheck,
  VENDOR: Bot,
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, register, logout } = useAuth();
  const { showToast, dark } = useThemeToast();

  const [mode, setMode] = useState<'login' | 'register'>(() =>
    searchParams.get('mode') === 'register' ? 'register' : 'login',
  );
  const [name, setName] = useState('');
  const [campus, setCampus] = useState('Rishihood University, Sonipat');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy('form');
    try {
      const authed =
        mode === 'login'
          ? await login({ email, password })
          : await register({ name, email, password, campus });
      showToast('success', `Welcome, ${authed.name} (${authed.role}).`);
      router.push(ROLE_REDIRECT[authed.role] ?? '/order');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const quickSignIn = async (acct: (typeof DEMO_ACCOUNTS)[number]) => {
    setError(null);
    setBusy(acct.email);
    try {
      const authed = await login({ email: acct.email, password: acct.password });
      showToast('success', `Signed in as ${authed.name} (${authed.role}).`);
      router.push(ROLE_REDIRECT[authed.role] ?? '/order');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ClickSpark sparkColor="#fc8019" sparkSize={9} sparkRadius={18} sparkCount={7} duration={360}>
      <div className="grid min-h-[100dvh] grid-cols-1 bg-white text-[#1e202d] lg:grid-cols-[1.06fr_0.94fr] dark:bg-[#0d0e13] dark:text-[#ededf0]">
        {/* Left Atmospheric Brand Showcase Panel (React Bits Aurora + Grid + SpotlightCard aesthetic) */}
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0c0d12] p-10 text-white lg:flex xl:p-14">
          {/* Flowing ambient aurora gradients (GPU-safe radial layers) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_18%_22%,rgba(252,128,25,0.28),transparent_70%),radial-gradient(50%_45%_at_82%_78%,rgba(13,122,95,0.24),transparent_70%),radial-gradient(45%_40%_at_76%_18%,rgba(243,195,52,0.14),transparent_65%)]"
          />
          {/* Subtle architectural square grid matching React Bits Squares */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(to_right,rgba(255,255,255,0.22)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.22)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_88%)]"
          />

          {/* Top Nav Links */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <Link href="/campuspulse" className="inline-flex items-center gap-2.5">
              <BrandMark size={30} />
              <span className="font-display text-xl font-bold tracking-tight text-white">
                CampusPulse
              </span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white/85 transition-colors hover:border-[#fc8019] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Swiggy
            </Link>
          </div>

          {/* Center Editorial Pitch + Interactive SpotlightCard */}
          <div className="relative z-10 my-auto max-w-[490px] space-y-8">
            <div>
              <h2 className="font-serif-accent text-5xl font-normal italic leading-[1.04] tracking-[-0.02em] text-white xl:text-[58px]">
                Group meals,
                <br />
                unlocked together.
              </h2>
              <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-white/65">
                Sign in with real JWT authentication backed by Express &amp; PostgreSQL to run event RFQs, prepay meals, scan HMAC QR passes, and replenish Hostel Pantry.
              </p>
            </div>

            <SpotlightCard
              theme="dark"
              spotlightColor="#fc8019"
              intensity={0.28}
              borderGlow={0.55}
              className="rounded-2xl"
              style={
                {
                  padding: '20px',
                  '--spotlight-card-surface': 'rgba(255,255,255,0.04)',
                  '--spotlight-card-border': 'rgba(255,255,255,0.12)',
                } as React.CSSProperties
              }
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#f3c334]">Volume tier savings</span>
                <span className="font-mono text-white/55">HackNight 2027</span>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { tier: 'Base', price: '₹160', active: false },
                  { tier: '50+', price: '₹150', active: false },
                  { tier: '100+', price: '₹140', active: false },
                  { tier: '150+', price: '₹125', active: true },
                ].map((item) => (
                  <div
                    key={item.tier}
                    className={`rounded-xl border px-2 py-2.5 ${
                      item.active
                        ? 'border-[#fc8019]/70 bg-[#fc8019]/20 text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/75'
                    }`}
                  >
                    <div className="text-[10px] font-medium opacity-75">{item.tier}</div>
                    <div className="font-display mt-0.5 text-base font-bold tabular">{item.price}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 text-[11px] text-white/60">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#6ee7b7]" />
                <span>Role-based JWT sessions · Simulated payments &amp; vendor RFQs</span>
              </div>
            </SpotlightCard>
          </div>

          <div className="relative z-10 flex items-center justify-between text-xs text-white/45">
            <span>Rishihood University, Sonipat</span>
            <span>Swiggy Hackathon Concept</span>
          </div>
        </aside>

        {/* Right Interactive Auth Surface */}
        <main className="relative flex flex-col justify-center overflow-y-auto px-5 py-7 sm:px-10 lg:px-12 xl:px-16">
          {/* Mobile top bar */}
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link href="/campuspulse" className="inline-flex items-center gap-2">
              <BrandMark size={26} />
              <span className="font-display text-lg font-bold">CampusPulse</span>
            </Link>
            <Link href="/" className="text-xs font-semibold text-[#fc8019]">
              ← Swiggy
            </Link>
          </div>

          <div className="mx-auto w-full max-w-[460px] space-y-4">
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#1e202d] dark:text-white">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="mt-1.5 text-sm text-[#5d6070] dark:text-[#9a9da8]">
                {mode === 'login'
                  ? 'Enter your credentials or choose a seeded role below.'
                  : 'Register a real student account to join campus batches.'}
              </p>
            </div>

            {user ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#1b7f4b]/30 bg-[#eaf7f0] p-4 dark:bg-[#0f291c]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#14532d] dark:text-[#86efac]">
                    <span className="truncate">{user.name}</span>
                    <StatusChip status={user.role} />
                  </div>
                  <div className="truncate font-mono text-[11px] text-[#14532d]/80 dark:text-[#86efac]/80">
                    {user.email}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    logout();
                    showToast('info', 'Signed out.');
                  }}
                >
                  Sign out
                </Button>
              </div>
            ) : null}

            {/* Animated Segmented Control (motion layoutId) */}
            <div className="relative grid grid-cols-2 rounded-xl bg-[#f3f3f0] p-1 dark:bg-[#1a1c24]">
              {(['login', 'register'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setError(null);
                    }}
                    className={`relative z-10 h-9 cursor-pointer rounded-lg text-xs font-bold transition-colors ${
                      active
                        ? 'text-[#1e202d] dark:text-white'
                        : 'text-[#686b78] hover:text-[#1e202d] dark:text-[#9a9da8] dark:hover:text-white'
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-lg bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)] dark:bg-[#2a2c38]"
                      />
                    ) : null}
                    {tab === 'login' ? 'Sign In' : 'Create Account'}
                  </button>
                );
              })}
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              <AnimatePresence mode="wait" initial={false}>
                {mode === 'register' ? (
                  <motion.div
                    key="register-fields"
                    initial={{ opacity: 0, transform: 'translateY(-6px)' }}
                    animate={{ opacity: 1, transform: 'translateY(0px)' }}
                    exit={{ opacity: 0, transform: 'translateY(-6px)' }}
                    transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                    className="space-y-3"
                  >
                    <label htmlFor="auth-name" className="block text-xs font-semibold text-[#3d4152] dark:text-[#c7c9d4]">
                      Full name
                      <div className="relative mt-1.5">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686b78]" />
                        <input
                          id="auth-name"
                          name="name"
                          autoComplete="name"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Rohan Sharma"
                          className="h-11 w-full rounded-xl border border-[#dcdce0] bg-white pl-10 pr-4 text-sm font-normal text-[#1e202d] transition-colors placeholder:text-[#8b8e9b] focus:border-[#fc8019] focus:outline-none focus:ring-2 focus:ring-[#fc8019]/20 dark:border-[#2e303e] dark:bg-[#171820] dark:text-white"
                        />
                      </div>
                    </label>

                    <label htmlFor="auth-campus" className="block text-xs font-semibold text-[#3d4152] dark:text-[#c7c9d4]">
                      Campus
                      <div className="relative mt-1.5">
                        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686b78]" />
                        <input
                          id="auth-campus"
                          name="campus"
                          value={campus}
                          onChange={(e) => setCampus(e.target.value)}
                          className="h-11 w-full rounded-xl border border-[#dcdce0] bg-white pl-10 pr-4 text-sm font-normal text-[#1e202d] transition-colors focus:border-[#fc8019] focus:outline-none focus:ring-2 focus:ring-[#fc8019]/20 dark:border-[#2e303e] dark:bg-[#171820] dark:text-white"
                        />
                      </div>
                    </label>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#3d4152] dark:text-[#c7c9d4]">
                Campus email
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686b78]" />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="organiser@campuspulse.demo"
                    className="h-11 w-full rounded-xl border border-[#dcdce0] bg-white pl-10 pr-4 text-sm font-normal text-[#1e202d] transition-colors placeholder:text-[#8b8e9b] focus:border-[#fc8019] focus:outline-none focus:ring-2 focus:ring-[#fc8019]/20 dark:border-[#2e303e] dark:bg-[#171820] dark:text-white"
                  />
                </div>
              </label>

              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#3d4152] dark:text-[#c7c9d4]">
                Password
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#686b78]" />
                  <input
                    id="auth-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-xl border border-[#dcdce0] bg-white pl-10 pr-11 text-sm font-normal text-[#1e202d] transition-colors placeholder:text-[#8b8e9b] focus:border-[#fc8019] focus:outline-none focus:ring-2 focus:ring-[#fc8019]/20 dark:border-[#2e303e] dark:bg-[#171820] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#686b78] hover:text-[#1e202d] dark:hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#e5b3b3] bg-[#fff5f5] px-3.5 py-2.5 text-xs font-medium text-[#8e1b1b] dark:border-[#6e2a2a] dark:bg-[#2a1212] dark:text-[#fca5a5]"
                >
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={busy !== null}
                className="group flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#fc8019] px-5 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(252,128,25,0.6)] transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#e56d0c] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy === 'form' ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Seeded Role Switcher */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#eaeae7] dark:bg-[#282a36]" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#686b78] dark:text-[#9a9da8]">
                  Quick demo roles · pass <code className="font-mono text-[#fc8019]">demo1234</code>
                </span>
                <div className="h-px flex-1 bg-[#eaeae7] dark:bg-[#282a36]" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {DEMO_ACCOUNTS.map((acct) => {
                  const Icon = ROLE_ICON[acct.role] ?? User;
                  const loadingThis = busy === acct.email;
                  return (
                    <SpotlightCard
                      key={acct.email}
                      theme={dark ? 'dark' : 'light'}
                      spotlightColor="#fc8019"
                      intensity={0.18}
                      borderGlow={0.45}
                      className="rounded-xl"
                      style={
                        {
                          padding: 0,
                          '--spotlight-card-surface': dark ? '#171820' : '#fafaf8',
                          '--spotlight-card-border': dark ? '#282a36' : '#e4e4e7',
                          '--spotlight-card-shadow': '0 1px 2px rgba(24,24,27,0.03)',
                        } as React.CSSProperties
                      }
                    >
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void quickSignIn(acct)}
                        className="flex w-full cursor-pointer items-center gap-2.5 p-3 text-left transition-transform active:scale-[0.98] disabled:opacity-50"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#fff2e6] text-[#fc8019] dark:bg-[#2e1e10]">
                          {loadingThis ? (
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#fc8019] border-t-transparent" />
                          ) : (
                            <Icon className="h-4 w-4" strokeWidth={2} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold">{acct.label}</div>
                          <div className="truncate font-mono text-[10px] text-[#686b78] dark:text-[#9a9da8]">
                            {acct.role}
                          </div>
                        </div>
                      </button>
                    </SpotlightCard>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </div>
    </ClickSpark>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-white dark:bg-[#0d0e13]" />}>
      <LoginContent />
    </Suspense>
  );
}
