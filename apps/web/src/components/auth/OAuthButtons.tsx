'use client';

import { useEffect, useState } from 'react';
import { getProviders, signIn } from 'next-auth/react';
import { Code2 } from 'lucide-react';

type Providers = Awaited<ReturnType<typeof getProviders>>;
type ProviderItem = { id: string; name: string };
/** Provider availability read from the server env, so the buttons can render without a client fetch. */
export type AvailableProviders = { google: boolean; github: boolean };

const IDS: (keyof AvailableProviders)[] = ['google', 'github'];

/** Google's "G", drawn inline so it needs no image request. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

const META: Record<string, { label: string; icon: () => React.JSX.Element }> = {
  google: { label: 'Google', icon: GoogleMark },
  github: { label: 'GitHub', icon: () => <Code2 className="h-4 w-4" aria-hidden="true" /> },
};

/** Fallback for screens that don't get the server-provided flags (e.g. account settings). */
export function useOAuthProviders() {
  const [providers, setProviders] = useState<ProviderItem[] | null>(null);
  useEffect(() => {
    let alive = true;
    getProviders()
      .then((list: Providers) => {
        if (!alive) return;
        setProviders(Object.values(list ?? {}).filter((p) => p.type === 'oauth').map((p) => ({ id: p.id, name: p.name })));
      })
      .catch(() => alive && setProviders([]));
    return () => {
      alive = false;
    };
  }, []);
  return providers;
}

export function providerLabel(id: string, fallback = id): string {
  return META[id]?.label ?? fallback;
}

export function ProviderIcon({ id }: { id: string }) {
  const Icon = META[id]?.icon;
  return Icon ? <Icon /> : null;
}

function Buttons({
  providers,
  callbackUrl,
  verb,
  hint,
}: {
  providers: ProviderItem[];
  callbackUrl: string;
  verb: string;
  hint?: string;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!providers.length) return null;

  return (
    <div>
      {/* Side by side only when each button has room for its label on one line. */}
      <div className="flex flex-wrap gap-3">
        {providers.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setBusy(p.id);
              // Normally the page leaves for the provider; if that fails, the buttons work again.
              void signIn(p.id, { callbackUrl }).catch(() => setBusy(null));
            }}
            disabled={busy !== null}
            className="btn-secondary min-w-0 flex-1 basis-60 py-2.5 text-sm"
          >
            <ProviderIcon id={p.id} />
            {busy === p.id ? 'Opening…' : `${verb} with ${providerLabel(p.id, p.name)}`}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-center text-xs text-ink/60">{hint}</p>}
      <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink/60" aria-hidden="true">
        <span className="h-px flex-1 bg-ink/10" />
        or with email
        <span className="h-px flex-1 bg-ink/10" />
      </div>
    </div>
  );
}

/** Dynamic version for client-only surfaces that don't already know which keys are set. */
function ButtonsFromProviders({ callbackUrl, verb, hint }: { callbackUrl: string; verb: string; hint?: string }) {
  const providers = useOAuthProviders();
  return <Buttons providers={providers ?? []} callbackUrl={callbackUrl} verb={verb} hint={hint} />;
}

/**
 * "Continue with Google / GitHub" buttons. `providers` comes from the server env; without it
 * the list is fetched from next-auth. Renders nothing when neither provider is set up.
 */
export default function OAuthButtons({
  callbackUrl,
  verb = 'Continue',
  providers,
  hint,
}: {
  callbackUrl: string;
  verb?: string;
  providers?: AvailableProviders;
  hint?: string;
}) {
  if (!providers) return <ButtonsFromProviders callbackUrl={callbackUrl} verb={verb} hint={hint} />;
  const list = IDS.filter((id) => providers[id]).map((id) => ({ id, name: providerLabel(id) }));
  return <Buttons providers={list} callbackUrl={callbackUrl} verb={verb} hint={hint} />;
}
