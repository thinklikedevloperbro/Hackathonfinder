import 'server-only';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import { connectDb, isDbConfigured, SiteSetting, Types, User } from '@hackathonfinder/db';
import { DEFAULT_SITE_THEME, isSiteTheme, type SiteTheme } from '@/lib/siteTheme';

const THEME_KEY = 'theme';
const THEME_TAG = 'site-theme';

// Every page's footer reads this, so it is cached with no time limit: a timer would turn the
// static pages (privacy, terms, ...) into ones rebuilt every few minutes. saveSiteTheme clears the
// tag and the pages, so a switch made in the admin shows on the next visit.
const loadTheme = unstable_cache(
  async (): Promise<SiteTheme> => {
    await connectDb();
    const doc = await SiteSetting.findOne({ key: THEME_KEY }).lean();
    return doc && isSiteTheme(doc.value) ? doc.value : DEFAULT_SITE_THEME;
  },
  ['site-theme'],
  { tags: [THEME_TAG] }
);

/** The look the public site uses right now: "christmas" or "standard". */
export async function getSiteTheme(): Promise<SiteTheme> {
  if (!isDbConfigured()) return DEFAULT_SITE_THEME;
  try {
    return await loadTheme();
  } catch (err) {
    console.error('[theme] Could not read the site theme:', err);
    return DEFAULT_SITE_THEME;
  }
}

export interface SiteThemeInfo {
  theme: SiteTheme;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** The current theme for the admin screen, with who changed it last and when (read fresh, not cached). */
export async function siteThemeInfo(): Promise<SiteThemeInfo> {
  await connectDb();
  const doc = await SiteSetting.findOne({ key: THEME_KEY }).lean();
  if (!doc) return { theme: DEFAULT_SITE_THEME, updatedAt: null, updatedBy: null };
  const by = doc.updatedBy ? await User.findById(doc.updatedBy).select('handle').lean() : null;
  return {
    theme: isSiteTheme(doc.value) ? doc.value : DEFAULT_SITE_THEME,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    updatedBy: by?.handle ?? null,
  };
}

/** Saves the theme and clears every cached page, so the whole site switches on the next visit. */
export async function saveSiteTheme(theme: SiteTheme, adminId: string): Promise<void> {
  await connectDb();
  await SiteSetting.findOneAndUpdate(
    { key: THEME_KEY },
    { $set: { value: theme, updatedBy: new Types.ObjectId(adminId) } },
    { upsert: true }
  );
  revalidateTag(THEME_TAG);
  revalidatePath('/', 'layout');
}
