'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { LockKeyhole, LogIn, UserPlus } from 'lucide-react';
import { clearGate, isExemptPath, isGateRequired, recordGateClick } from '@/lib/loginGate';
import OAuthButtons from './OAuthButtons';
import { safeNext, withNext } from './authUtils';

/**
 * Sign-in wall. A signed-out visitor gets a few free clicks anywhere on the site; the next one is
 * stopped and a sign-in dialog covers the page. It has no close button, Escape and the backdrop
 * don't dismiss it, and it comes back on every page and reload until the visitor signs in. Only a
 * session the server has accepted (next-auth status "authenticated") removes it; a banned or
 * quarantined account is signed out by the server, so the wall returns.
 * Sign-in, sign-up, password recovery and the legal pages stay open so the visitor can finish.
 */
export default function LoginGate() {
  const { status } = useSession();
  const pathname = usePathname() ?? '/';
  const statusRef = useRef(status);
  const box = useRef<HTMLDivElement>(null);
  const [required, setRequired] = useState(false);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    statusRef.current = status;
    if (status === 'authenticated') {
      clearGate();
      setRequired(false);
    } else if (status === 'unauthenticated' && isGateRequired()) {
      setRequired(true);
    }
  }, [status]);

  const open = required && status === 'unauthenticated' && !isExemptPath(pathname);

  // Where to come back to after signing in: the page the visitor is on.
  useEffect(() => {
    if (open) setNext((current) => current ?? safeNext(`${window.location.pathname}${window.location.search}`));
  }, [open]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!event.isTrusted || statusRef.current !== 'unauthenticated') return;
      if (isExemptPath(window.location.pathname)) return;
      const target = event.target as Element | null;
      // Clicks in the dialog itself, and on the cookie notice, are free.
      if (target?.closest?.('[data-login-gate], [aria-label="Analytics consent"]')) return;

      if (!recordGateClick()) return;
      // This click doesn't go through: no navigation, no button action.
      event.preventDefault();
      event.stopPropagation();
      const anchor = target?.closest?.('a[href]');
      let to = `${window.location.pathname}${window.location.search}`;
      if (anchor) {
        try {
          const url = new URL(anchor.getAttribute('href') || '', window.location.href);
          if (url.origin === window.location.origin) to = `${url.pathname}${url.search}`;
        } catch {
          /* keep the current page */
        }
      }
      setNext(safeNext(to));
      setRequired(true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault(); // not dismissible
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
      if (!items.length) return;
      const index = items.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && index <= 0) {
        event.preventDefault();
        items[items.length - 1]?.focus();
      } else if (!event.shiftKey && (index === -1 || index === items.length - 1)) {
        event.preventDefault();
        items[0]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (!open) return null;
  const back = next ?? '/';

  return (
    <div data-login-gate className="fixed inset-0 z-[90] flex items-end justify-center bg-navy/60 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hf-login-gate-title"
        aria-describedby="hf-login-gate-text"
        className="hf-fade-in card max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto p-6 shadow-lift sm:p-7"
      >
        <span className="inline-flex rounded-lg bg-accent/10 p-3 text-brand-700 dark:text-brand-300">
          <LockKeyhole className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 id="hf-login-gate-title" className="mt-4 font-sans text-xl font-bold normal-case tracking-normal sm:text-2xl">
          Sign in to keep exploring
        </h2>
        <p id="hf-login-gate-text" className="mt-2 text-sm leading-6 text-ink/70">
          HackathonFinder is free. Sign in or create an account to keep browsing hackathons, save the ones you like, get deadline reminders and find teammates.
        </p>

        <div className="mt-6">
          <OAuthButtons callbackUrl={back} verb="Continue" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href={withNext('/signup', back)} className="btn-primary flex-1 justify-center">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Sign up free
            </Link>
            <Link href={withNext('/login', back)} className="btn-secondary flex-1 justify-center">
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign in
            </Link>
          </div>
        </div>

        <p className="mt-5 text-center text-xs leading-5 text-ink/60">
          By continuing you agree to our{' '}
          <Link href="/terms" className="underline hover:text-ink">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline hover:text-ink">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
