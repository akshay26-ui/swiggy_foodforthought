'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { Button, StatusChip } from '@/components/ui/primitives';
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

export default function LoginPage() {
  const router = useRouter();
  const { user, login, register, logout } = useAuth();
  const { showToast } = useThemeToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [campus, setCampus] = useState('Rishihood University, Sonipat');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      showToast('success', `Signed in as ${authed.name} (${authed.role}).`);
      router.push(ROLE_REDIRECT[authed.role] ?? '/order');
    } catch (err) {
      setError(getErrorMessage(err, 'Authentication failed.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-[980px] space-y-8">
      <div className="border-b border-[#eaeae7] pb-6 dark:border-[#2a2c38]">
        <h1 className="font-display text-3xl font-bold tracking-[-0.025em]">
          Sign in to CampusPulse
        </h1>
        <p className="mt-1.5 text-sm text-[#5d6070] dark:text-[#9a9da8]">
          Authenticate with real JWT sessions backed by Express &amp; PostgreSQL, or pick any seeded account below.
        </p>
      </div>

      {user ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-xs text-[#5d6070] dark:text-[#9a9da8]">Currently signed in</div>
            <div className="mt-0.5 flex items-center gap-2 font-bold">
              {user.name}
              <StatusChip status={user.role} />
            </div>
            <div className="font-mono text-xs text-[#5d6070] dark:text-[#9a9da8]">{user.email}</div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              logout();
              showToast('info', 'Signed out.');
            }}
          >
            Sign out
          </Button>
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        <form onSubmit={(e) => void handleSubmit(e)} className="panel space-y-4 p-6">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'login' ? 'primary' : 'secondary'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
            >
              <LogIn className="h-3.5 w-3.5" /> Sign in
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'register' ? 'primary' : 'secondary'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
            >
              <UserPlus className="h-3.5 w-3.5" /> Create student account
            </Button>
          </div>

          {mode === 'register' ? (
            <>
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
                Full name
                <input
                  id="auth-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#dcdcd8] bg-white px-3 text-sm font-normal text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
                />
              </label>
              <label htmlFor="auth-campus" className="block text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
                Campus
                <input
                  id="auth-campus"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#dcdcd8] bg-white px-3 text-sm font-normal text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
                />
              </label>
            </>
          ) : null}

          <label htmlFor="auth-email" className="block text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
            Email
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-10 w-full rounded-[10px] border border-[#dcdcd8] bg-white px-3 text-sm font-normal text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
            />
          </label>

          <label htmlFor="auth-password" className="block text-xs font-medium text-[#5d6070] dark:text-[#9a9da8]">
            Password
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 h-10 w-full rounded-[10px] border border-[#dcdcd8] bg-white px-3 text-sm font-normal text-[#282c3f] dark:border-[#343644] dark:bg-[#121214] dark:text-white"
            />
          </label>

          {error ? (
            <div role="alert" className="rounded-[10px] bg-[#feeeee] p-3 text-xs font-medium text-[#8e1b1b] dark:bg-[#2d1313] dark:text-[#fca5a5]">
              {error}
            </div>
          ) : null}

          <Button type="submit" variant="primary" className="w-full" loading={busy === 'form'}>
            {mode === 'login' ? 'Sign in' : 'Register & sign in'}
          </Button>
        </form>

        <section className="panel p-6">
          <h2 className="text-base font-bold">Seeded accounts</h2>
          <p className="mt-1 text-xs text-[#5d6070] dark:text-[#9a9da8]">
            All seeded accounts use password <code className="font-mono font-semibold text-[#fc8019]">demo1234</code> and call <code className="font-mono">POST /auth/login</code>.
          </p>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setError(null);
                  setBusy(acct.email);
                  try {
                    const authed = await login({
                      email: acct.email,
                      password: acct.password,
                    });
                    showToast('success', `Signed in as ${authed.name} (${authed.role}).`);
                    router.push(ROLE_REDIRECT[authed.role] ?? '/order');
                  } catch (err) {
                    setError(getErrorMessage(err));
                  } finally {
                    setBusy(null);
                  }
                }}
                className="flex cursor-pointer flex-col items-start rounded-[12px] border border-[#eaeae7] bg-[#fafaf8] p-3.5 text-left transition-colors hover:border-[#fc8019] disabled:opacity-50 dark:border-[#2a2c38] dark:bg-[#23252f]"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold">{acct.label}</span>
                  <span className="font-mono text-[10px] font-semibold text-[#fc8019]">{acct.role}</span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#5d6070] dark:text-[#9a9da8]">{acct.email}</div>
                <div className="mt-1.5 text-xs text-[#5d6070] dark:text-[#9a9da8]">{acct.summary}</div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
