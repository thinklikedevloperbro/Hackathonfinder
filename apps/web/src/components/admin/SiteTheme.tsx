'use client';

import useSWR from 'swr';
import { Check } from 'lucide-react';
import { apiFetch, swrFetcher } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { SITE_THEME_INFO, SITE_THEMES, type SiteTheme } from '@/lib/siteTheme';
import { ActionStatus, Ago, Badge, Button, ErrorBox, Loading, Panel, useAction, useConfirm } from './ui';

interface ThemeInfo {
  theme: SiteTheme;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Switches the public site between the Christmas look and the standard station look. */
export default function SiteThemePanel() {
  const { data, error: loadError, mutate } = useSWR<ThemeInfo>('/api/admin/theme', swrFetcher);
  const { busy, error, done, run } = useAction();
  const [dialog, confirm] = useConfirm();

  const pick = async (theme: SiteTheme) => {
    if (!data || data.theme === theme) return;
    const okay = await confirm({
      title: `Switch the whole site to the ${SITE_THEME_INFO[theme].name} theme?`,
      body: <p>Every visitor sees it on their next page load. You can switch back here at any time.</p>,
      confirmLabel: `Use ${SITE_THEME_INFO[theme].name}`,
    });
    if (!okay) return;
    const next = await run(
      theme,
      () => apiFetch<ThemeInfo>('/api/admin/theme', { method: 'PATCH', body: { theme } }),
      (r) => `The site now uses the ${SITE_THEME_INFO[r.theme].name} theme.`
    );
    if (next) await mutate(next, { revalidate: false });
  };

  return (
    <Panel
      title="Site theme"
      action={data && <Badge tone="solid">{SITE_THEME_INFO[data.theme].name} is live</Badge>}
    >
      {dialog}
      {loadError && <ErrorBox>{loadError.message}</ErrorBox>}
      {!data && !loadError && <Loading />}
      {data && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {SITE_THEMES.map((theme) => {
              const live = data.theme === theme;
              return (
                <div key={theme} className={cn('flex flex-col gap-3 border p-4', live ? 'border-black' : 'border-neutral-300')}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{SITE_THEME_INFO[theme].name}</h3>
                    {live && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        In use
                      </span>
                    )}
                  </div>
                  <p className="flex-1 text-sm text-neutral-600">{SITE_THEME_INFO[theme].description}</p>
                  <Button
                    variant={live ? 'secondary' : 'primary'}
                    size="sm"
                    className="self-start"
                    disabled={live || Boolean(busy)}
                    busy={busy === theme}
                    onClick={() => pick(theme)}
                  >
                    {live ? 'In use' : `Use ${SITE_THEME_INFO[theme].name}`}
                  </Button>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-neutral-500">
            {data.updatedAt ? (
              <>
                Last changed <Ago at={data.updatedAt} />
                {data.updatedBy ? ` by @${data.updatedBy}` : ''}.
              </>
            ) : (
              'Not changed yet: the site starts with the Christmas theme.'
            )}{' '}
            Switching is logged in the audit log below.
          </p>
          <ActionStatus error={error} done={done} />
        </div>
      )}
    </Panel>
  );
}
