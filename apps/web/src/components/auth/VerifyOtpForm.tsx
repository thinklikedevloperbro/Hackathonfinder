'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MailCheck, Send } from 'lucide-react';
import { ApiClientError, apiFetch } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { withNext } from './authUtils';
import { FormNotice } from './AuthShell';
import { getDeviceId, warmDeviceId } from '@/lib/deviceId';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Standalone verification, used when someone tries to sign in before confirming their email. */
export default function VerifyOtpForm({ email: initialEmail, next }: { email: string; next: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [error, setError] = useState<React.ReactNode>(null);
  const [fieldError, setFieldError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  useEffect(() => warmDeviceId(), []);

  const send = async () => {
    if (!EMAIL.test(email.trim())) {
      setError('Add a valid email first.');
      return;
    }
    setSending(true);
    setError(null);
    setDone('');
    try {
      await apiFetch('/api/auth/otp/send', { body: { email: email.trim(), deviceId: await getDeviceId() } });
      setDone('If this address is waiting to be confirmed, a 6-digit code is on its way. It works for 10 minutes.');
      setCode('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Couldn’t send the email. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError('Add a valid email first.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setFieldError('Enter the 6 digits from your email.');
      return;
    }
    setBusy(true);
    setError(null);
    setFieldError('');
    try {
      await apiFetch('/api/auth/otp/verify', { body: { email: email.trim(), code, deviceId: await getDeviceId() } });
      router.replace(withNext('/login?verified=1', next));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldError(err.fields?.code ?? err.message);
        setError(err.message);
      } else setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 className="font-sans text-2xl font-bold normal-case tracking-normal">Verify your email</h2>
      <p className="mt-1 text-sm text-ink/70">Enter the 6-digit code we sent so you can sign in with your password.</p>

      <div className="mt-6 space-y-4">
        {error && <FormNotice tone="error">{error}</FormNotice>}
        {done && <FormNotice tone="success">{done}</FormNotice>}
      </div>

      <form onSubmit={verify} noValidate className="mt-6 space-y-5">
        <div>
          <label htmlFor="verify-email-address" className="label">
            Email
          </label>
          <input
            id="verify-email-address"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
            maxLength={200}
          />
        </div>
        <div>
          <label htmlFor="verify-email-code" className="label">
            6-digit code
          </label>
          <input
            id="verify-email-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className={cn('input tracking-[0.5em]', fieldError && 'border-brand-500')}
            aria-invalid={Boolean(fieldError) || undefined}
            aria-describedby={fieldError ? 'verify-code-error' : undefined}
          />
          {fieldError && (
            <p id="verify-code-error" className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-300">
              {fieldError}
            </p>
          )}
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          <MailCheck className="h-4 w-4" aria-hidden="true" />
          {busy ? 'Verifying…' : 'Verify email'}
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button type="button" onClick={() => void send()} disabled={sending} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300">
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {sending ? 'Sending…' : 'Email me a new code'}
        </button>
        <Link href={withNext('/login', next)} className="text-ink/60 underline hover:text-ink">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
