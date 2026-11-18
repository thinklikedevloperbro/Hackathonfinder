'use client';

import { CONSENT_EVENT } from '@/lib/consent';

/** Footer button that reopens the analytics consent banner. */
export default function ConsentSettingsLink({ className, label = 'Cookie settings' }: { className?: string; label?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(CONSENT_EVENT))}>
      {label}
    </button>
  );
}
