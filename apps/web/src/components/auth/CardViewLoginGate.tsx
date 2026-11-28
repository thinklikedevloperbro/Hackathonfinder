'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { BookmarkCheck, LogIn, UserPlus, X } from 'lucide-react';
import { markPromptShown, recordCardView } from '@/lib/cardViews';
import { isAdminPath } from '@/lib/visitor';
import { safeNext, withNext } from './authUtils';

/** Public listing detail routes, e.g. /hackathons/ai-summit-2026. */
const DETAIL_PATH = /^\/hackathons\/[^/]+\/?$/;

/**
 * Counts listing detail pages opened by a signed-out visitor and, on the third distinct card,
 * shows a login prompt once. Mounted globally in Providers so every card surface is covered
 * (home grid, explorer, saved, calendar, city pages and "similar" cards) without touching the
 * server-rendered card components. Navigation is never blocked: the prompt appears over the
 * detail page the visitor just opened.
 */
export default function CardViewLoginGate() {
  const { status } = useSession();
  const statusRef = useRef(status);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // Only a plain left click on a link; modified clicks open a new tab and are not a "view".
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
      if (statusRef.current !== 'unauthenticated') return;
      if (isAdminPath(window.location.pathname)) return;

      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!anchor) return;
      let url: URL;
      try {
        url = new URL(anchor.getAttribute('href') || '', window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin || !DETAIL_PATH.test(url.pathname)) return;

      const slug = url.pathname.split('/')[2];
      if (!slug) return;
      const { shouldPrompt } = recordCardView(slug);
      if (!shouldPrompt) return;

      // Claim the prompt before showing it: a second click cannot queue a second modal.
      markPromptShown();
      setNext(safeNext(`${url.pathname}${url.search}`));
      setOpen(true);
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.querySelector<HTMLElement>('a[href], button')?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(box.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
      if (!items.length) return;
      const index = items.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey && index <= 0) {
        event.preventDefault();
        items[items.length - 1]?.focus();
      } else if (!event.shiftKey && index === items.length - 1) {
        event.preventDefault();
        items[0]?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-navy/50 p-3 sm:items-center sm:p-4"
      onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hf-login-gate-title"
        aria-describedby="hf-login-gate-text"
        className="hf-fade-in card w-full max-w-md p-6 shadow-lift sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="inline-flex rounded-lg bg-accent/10 p-3 text-brand-700 dark:text-brand-300">
            <BookmarkCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="-mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-ink/5 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 id="hf-login-gate-title" className="mt-4 font-sans text-xl font-bold normal-case tracking-normal sm:text-2xl">
          Found something you like?
        </h2>
        <p id="hf-login-gate-text" className="mt-2 text-sm leading-6 text-ink/70">
          You’ve had a look at a few hackathons. Create a free account to save the ones you want, follow your city and get a reminder before registration closes.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href={withNext('/signup', next)} onClick={() => setOpen(false)} className="btn-primary flex-1 justify-center">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Create a free account
          </Link>
          <Link href={withNext('/login', next)} onClick={() => setOpen(false)} className="btn-secondary flex-1 justify-center">
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Sign in
          </Link>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="mt-4 w-full py-1 text-sm font-medium text-muted hover:text-ink">
          Maybe later
        </button>
      </div>
    </div>
  );
}
