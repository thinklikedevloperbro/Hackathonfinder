'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, signOut } from 'next-auth/react';
import { LogIn } from 'lucide-react';
import { BrandMark } from '@/components/BrandMark';
import { Button, ErrorBox, inputClass, labelClass, Notice } from './ui';

const NOT_ADMIN = 'This account isn’t an admin.';

function errorText(code: string | null | undefined): string {
  if (!code) return '';
  if (code === 'CredentialsSignin') return 'That email and password don’t match.';
  if (code === 'AccountBanned') return 'This account is suspended.';
  if (code === 'TooManyAttempts') return 'Too many sign-in attempts. Wait 15 minutes and try again.';
  if (code === 'EmailNotVerified') return 'Confirm your email with the 4-digit code we sent, then sign in again.';
  if (code === 'AccessDenied') return 'That account can’t sign in.';
  return 'Signing in didn’t work. Please try again.';
}

/** The admin sign-in. Anyone can try, but only verified admin accounts get past it. */
export default function AdminLogin({ next, denied, error: initialError }: { next: string; denied: boolean; error: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(errorText(initialError));
  const [signedInOther, setSignedInOther] = useState(denied);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Add your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await signIn('credentials', { redirect: false, email: email.trim(), password });
      if (!res || res.error) {
        setError(errorText(res?.error ?? 'Default'));
        setBusy(false);
        return;
      }
      // Signed in: now make sure it's an admin account before going in.
      const check = await fetch('/api/admin/me', { credentials: 'same-origin', cache: 'no-store' });
      if (check.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      await signOut({ redirect: false });
      setPassword('');
      setError(`${NOT_ADMIN} If you were just made an admin, wait a moment and sign in again.`);
      setBusy(false);
    } catch {
      setError('You seem to be offline. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <BrandMark className="h-7 w-7 shrink-0" />
          HackathonFinder
        </p>
        <h1 className="mt-1 text-2xl font-semibold">Admin sign in</h1>
        <p className="mt-1 text-sm text-neutral-500">For the HackathonFinder team only. Email and password.</p>

        <div className="mt-6 space-y-3">
          {error && <ErrorBox>{error}</ErrorBox>}
          {signedInOther && (
            <Notice>
              <p>{NOT_ADMIN} You’re signed in with a student account.</p>
              <button
                type="button"
                className="mt-2 font-medium underline underline-offset-2"
                onClick={async () => {
                  await signOut({ redirect: false });
                  setSignedInOther(false);
                  router.refresh();
                }}
              >
                Sign out and use an admin account
              </button>
            </Notice>
          )}
        </div>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className={labelClass}>
              Email
            </label>
            <input id="admin-email" type="email" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="admin-password" className={labelClass}>
              Password
            </label>
            <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </div>
          <Button type="submit" variant="primary" className="w-full" busy={busy} icon={LogIn}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
          <p className="text-center text-sm text-neutral-500">
            Forgot your password?{' '}
            <Link href="/forgot-password?next=%2Fadmin%2Flogin" className="font-medium text-neutral-900 underline underline-offset-2">
              Reset it by email
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
