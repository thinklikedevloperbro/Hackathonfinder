'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { MailCheck, UserPlus } from 'lucide-react';
import { ApiClientError, apiFetch } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { authErrorMessage, passwordStrength, withNext } from './authUtils';
import { FormNotice } from './AuthShell';
import OAuthButtons, { type AvailableProviders } from './OAuthButtons';
import PasswordField from './PasswordField';
import { getDeviceId, warmDeviceId } from '@/lib/deviceId';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = 'name' | 'email' | 'password';

export default function SignupForm({ next, providers }: { next: string | null; providers?: AvailableProviders }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<'details' | 'code'>('details');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [done, setDone] = useState('');
  const [mailSent, setMailSent] = useState(true);
  const [resending, setResending] = useState(false);
  // Bot trap: hidden from people, filled in by bots that complete every field.
  const [trap, setTrap] = useState('');
  useEffect(() => warmDeviceId(), []);
  // After sign-up: onboarding first, then back to where they came from.
  const welcome = withNext('/profile?welcome=1', next);

  const set = (key: Field, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const email = form.email.trim().toLowerCase();

  const validate = () => {
    const found: Partial<Record<Field, string>> = {};
    if (form.name.trim().length < 2) found.name = 'Add your name.';
    if (!EMAIL.test(email)) found.email = 'Add a valid email.';
    if (passwordStrength(form.password).score === 0) found.password = 'Use at least 8 characters, with a letter and a number.';
    return found;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    const first = (['name', 'email', 'password'] as Field[]).find((k) => found[k]);
    if (first) {
      document.getElementById(`signup-${first}`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await apiFetch<{ mailSent?: boolean }>('/api/auth/register', {
        body: { name: form.name.trim(), email, password: form.password, website2: trap || undefined, deviceId: await getDeviceId() },
      });
      setMailSent(result?.mailSent !== false);
      setDone('');
      setStage('code');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 409) {
          setError(
            <>
              {err.message}{' '}
              <Link href={withNext('/login', next)} className="font-semibold underline">
                Sign in
              </Link>
            </>
          );
          return;
        }
        if (err.fields) setErrors(err.fields as Partial<Record<Field, string>>);
        setError(err.message);
      } else setError('Something went wrong. Please try again.');
      return;
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setCodeError('Enter the 6 digits from your email.');
      return;
    }
    setBusy(true);
    setError(null);
    setCodeError('');
    setDone('');
    try {
      // The password goes along: whoever proves the mailbox sets it.
      await apiFetch('/api/auth/otp/verify', { body: { email, code, password: form.password, deviceId: await getDeviceId() } });
      // The account is confirmed; now sign in with the password kept from step one.
      const res = await signIn('credentials', { redirect: false, email, password: form.password, deviceId: (await getDeviceId()) ?? '' });
      if (!res || res.error) {
        setError(authErrorMessage(res?.error ?? 'Default'));
        return;
      }
      router.replace(welcome);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setCodeError(err.fields?.code ?? err.message);
        setError(err.message);
      } else setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    setCodeError('');
    setDone('');
    try {
      await apiFetch('/api/auth/otp/send', { body: { email, deviceId: await getDeviceId() } });
      setMailSent(true);
      setCode('');
      setDone('A new code is on its way.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Couldn’t send another code. Please try again.');
    } finally {
      setResending(false);
    }
  };

  const fieldProps = (key: Field) => ({
    'aria-invalid': Boolean(errors[key]) || undefined,
    'aria-describedby': errors[key] ? `signup-${key}-error` : undefined,
  });
  const fieldError = (key: Field) =>
    errors[key] && (
      <p id={`signup-${key}-error`} className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-300">
        {errors[key]}
      </p>
    );

  if (stage === 'code') {
    return (
      <div>
        <h2 className="font-sans text-2xl font-bold normal-case tracking-normal">Check your email</h2>
        <p className="mt-1 text-sm text-ink/70">
          We sent a 6-digit code to <strong className="text-ink">{email}</strong>. It works for 10 minutes.
        </p>

        <div className="mt-6 space-y-4">
          {error && <FormNotice tone="error">{error}</FormNotice>}
          {!mailSent && <FormNotice tone="error">We couldn’t deliver the email. Check the address, then resend the code.</FormNotice>}
          {done && <FormNotice tone="success">{done}</FormNotice>}
        </div>

        <form onSubmit={verify} noValidate className="mt-6 space-y-5">
          <div>
            <label htmlFor="signup-code" className="label">
              6-digit verification code
            </label>
            <input
              id="signup-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              placeholder="000000"
              className={cn('input tracking-[0.5em]', codeError && 'border-brand-500')}
              aria-invalid={Boolean(codeError) || undefined}
              aria-describedby={codeError ? 'signup-code-error' : undefined}
            />
            {codeError && (
              <p id="signup-code-error" className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-300">
                {codeError}
              </p>
            )}
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            <MailCheck className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Verifying…' : 'Verify and continue'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <button type="button" onClick={() => void resend()} disabled={resending || busy} className="font-semibold text-brand-700 hover:underline disabled:opacity-50 dark:text-brand-300">
            {resending ? 'Sending…' : 'Resend code'}
          </button>
          <button
            type="button"
            onClick={() => {
              setStage('details');
              setCode('');
              setCodeError('');
              setDone('');
            }}
            className="text-ink/60 underline hover:text-ink"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="font-sans text-2xl font-bold normal-case tracking-normal">Create your account</h2>
      <p className="mt-1 text-sm text-ink/70">
        Already have one?{' '}
        <Link href={withNext('/login', next)} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
          Sign in
        </Link>
      </p>

      {error && (
        <div className="mt-6">
          <FormNotice tone="error">{error}</FormNotice>
        </div>
      )}

      <div className="mt-6">
        <OAuthButtons
          callbackUrl={welcome}
          providers={providers}
          hint="First time here? Your account is created automatically — no password needed."
        />
      </div>

      <form onSubmit={submit} noValidate className="mt-6 space-y-5">
        <div>
          <label htmlFor="signup-name" className="label">
            Your name
          </label>
          <input
            id="signup-name"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            autoComplete="name"
            maxLength={80}
            placeholder="e.g. Ananya Sharma…"
            className={cn('input', errors.name && 'border-brand-500')}
            {...fieldProps('name')}
          />
          {fieldError('name')}
        </div>
        <div>
          <label htmlFor="signup-email" className="label">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            spellCheck={false}
            inputMode="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            placeholder="you@college.edu"
            className={cn('input', errors.email && 'border-brand-500')}
            {...fieldProps('email')}
          />
          {fieldError('email')}
          {!errors.email && <p className="mt-1 text-xs text-ink/60">We’ll email you a 6-digit code to confirm it. No spam.</p>}
        </div>
        <PasswordField
          id="signup-password"
          label="Password"
          value={form.password}
          onChange={(v) => set('password', v)}
          autoComplete="new-password"
          error={errors.password}
          showStrength
        />
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="signup-website2">Leave this empty</label>
          <input id="signup-website2" name="website2" type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {busy ? 'Creating your account…' : 'Create my account'}
        </button>
        <p className="text-center text-xs leading-5 text-ink/60">
          By signing up you agree to our{' '}
          <Link href="/terms" className="underline hover:text-ink">
            terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline hover:text-ink">
            privacy policy
          </Link>
          .
        </p>
      </form>
    </div>
  );
}
