'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { UserRole } from '@campuspulse/shared';
import { Lock } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useThemeToast } from '@/components/providers/ThemeToastProvider';
import { Button } from '@/components/ui/primitives';
import { getErrorMessage } from '@/lib/api-client';
import { DEMO_ACCOUNTS } from '@/lib/demo-accounts';

interface AuthGateProps {
  allowedRoles?: UserRole[];
  title: string;
  description: string;
}

export const AuthGate: React.FC<AuthGateProps> = ({ allowedRoles, title, description }) => {
  const { user, login } = useAuth();
  const { showToast } = useThemeToast();
  const [busy, setBusy] = useState<string | null>(null);

  const recommended = allowedRoles?.length
    ? DEMO_ACCOUNTS.filter((a) => allowedRoles.includes(a.role))
    : DEMO_ACCOUNTS;

  return (
    <div className="panel mx-auto max-w-[640px] space-y-5 p-8">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff2e6] text-[#fc8019] dark:bg-[#312010]">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <p className="mt-1 text-sm text-[#5d6070] dark:text-[#9a9da8]">{description}</p>
          {user ? (
            <p className="mt-2 text-xs font-medium text-[#c62828] dark:text-[#fca5a5]">
              Signed in as {user.name} ({user.role}). Switch to an authorised account below.
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {recommended.map((acct) => (
          <Button
            key={acct.email}
            size="sm"
            variant="primary"
            loading={busy === acct.email}
            onClick={async () => {
              setBusy(acct.email);
              try {
                const authed = await login({ email: acct.email, password: acct.password });
                showToast('success', `Signed in as ${authed.name} (${authed.role}).`);
              } catch (err) {
                showToast('error', getErrorMessage(err));
              } finally {
                setBusy(null);
              }
            }}
          >
            Sign in as {acct.label} ({acct.role})
          </Button>
        ))}
        <Link href="/login">
          <Button size="sm" variant="secondary">All accounts &amp; register</Button>
        </Link>
      </div>
    </div>
  );
};
