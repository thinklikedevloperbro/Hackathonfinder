import { z } from 'zod';
import { readBody } from '@/server/api';
import { adminRoute, audit } from '@/server/admin';
import { saveSiteTheme, siteThemeInfo } from '@/server/siteTheme';
import { SITE_THEME_INFO, SITE_THEMES } from '@/lib/siteTheme';

/** The public site's current theme, and who changed it last. */
export const GET = adminRoute(async () => siteThemeInfo());

const PatchBody = z.object({ theme: z.enum(SITE_THEMES) }).strict();

/** Switches the whole public site between the Christmas and the standard look. */
export const PATCH = adminRoute(
  async ({ req, user }) => {
    const { theme } = await readBody(req, PatchBody);
    const before = await siteThemeInfo();
    if (before.theme === theme) return before;
    await saveSiteTheme(theme, user.id);
    await audit(
      user,
      'site.theme',
      'site',
      'theme',
      `Switched the site theme to ${SITE_THEME_INFO[theme].name} (was ${SITE_THEME_INFO[before.theme].name})`,
      { from: before.theme, to: theme }
    );
    return siteThemeInfo();
  },
  { limit: 10, windowMs: 60_000 }
);
