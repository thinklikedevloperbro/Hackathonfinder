'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MailWarning, X } from 'lucide-react';

/**
 * "Confirm your email" with a resend button, plus the result of clicking the emailed
 * link (?verified=1 or ?verified=expired).
 */
export default function VerifyEmailBanner({
  email,
  verified,
  linkResult,
}: {
  email: string;
  verified: boolean;
  linkResult: 'ok' | 'expired' | null;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (verified) {
    if (linkResult !== 'ok' || dismissed) return null;
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg border border-accent/25 bg-accent/[0.07] px-4 py-3 text-sm text-ink">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <p className="flex-1">
          <strong>Email confirmed.</strong> You’ll now get deadline reminders and team requests at {email}.
        </p>
        <button type="button" onClick={() => setDismissed(true)} className="rounded-lg p-1 hover:bg-ink/5" aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }
  if (!email) return null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-ink/15 bg-ink/[0.04] px-4 py-3 text-sm text-ink sm:flex-row sm:items-center">
      <MailWarning className="hidden h-5 w-5 shrink-0 sm:block" aria-hidden="true" />
      <p className="flex-1" aria-live="polite">
        {linkResult === 'expired' ? (
          <>
            <strong>That link has expired or was already used.</strong> Use a 6-digit code instead to confirm {email}.
          </>
        ) : (
          <>
            <strong>Confirm your email</strong> with a 6-digit code sent to {email}, so we can send deadline reminders and team requests.
          </>
        )}
      </p>
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <Link href={`/verify-email?email=${encodeURIComponent(email)}`} className="btn-secondary px-4 py-2 text-sm">
          Get a code
        </Link>
      </div>
    </div>
  );
}
