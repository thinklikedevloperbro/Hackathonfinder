// The site's seasonal look, switched by an admin in /admin/settings (server/siteTheme.ts reads it).
// Client-safe: the admin screen imports the names and descriptions from here.

export const SITE_THEMES = ['christmas', 'standard'] as const;
export type SiteTheme = (typeof SITE_THEMES)[number];

/** Used until an admin picks one, and whenever the setting can't be read. */
export const DEFAULT_SITE_THEME: SiteTheme = 'christmas';

export const SITE_THEME_INFO: Record<SiteTheme, { name: string; description: string }> = {
  christmas: {
    name: 'Christmas',
    description: 'Snowfall and fairy lights on the home page, the hanging station sign with icicles, and the tree and sleigh in the footer.',
  },
  standard: {
    name: 'Standard',
    description: 'The everyday HackathonFinder station look, as it was before December. No seasonal decorations anywhere.',
  },
};

export function isSiteTheme(value: unknown): value is SiteTheme {
  return typeof value === 'string' && (SITE_THEMES as readonly string[]).includes(value);
}
