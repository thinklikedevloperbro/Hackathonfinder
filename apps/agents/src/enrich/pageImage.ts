import { errorMessage } from '../errors';
import type { Http } from '../http';
import { hostOf, isPlaceholderImage } from '../text';
import { downloadImage } from './images';

// When a source gives no banner, the event's own page usually has one: the picture it
// shows when shared (og:image, twitter:image) or the image in its schema.org Event. We
// take it only when it is really this event's: not the site's default share card (the same
// picture on other events' pages), not a logo or icon (too small, or a small square), and
// not a placeholder. Otherwise the website shows a banner with the event's name.

/** Pages we never read for a banner: social sites (login walls) and form builders (one generic card for every form). */
const SKIP_HOSTS =
  /(^|\.)(instagram\.com|facebook\.com|fb\.me|linkedin\.com|lnkd\.in|x\.com|twitter\.com|t\.me|whatsapp\.com|wa\.me|forms\.gle|typeform\.com|tally\.so|jotform\.com|airtable\.com|bit\.ly|tinyurl\.com|youtube\.com|youtu\.be)$/i;
const SKIP_PATHS = /^https?:\/\/docs\.google\.com\/forms\//i;

/** File names that are a site's mark, not an event's picture. */
const GENERIC_NAME = /(^|[\/_.-])(logo|logos|favicon|apple-touch-icon|icon|icons|brand|avatar|profile|og[-_]?default|default[-_]?og|site[-_]?(image|card|banner)|share[-_]?(image|card)|social[-_]?(image|card|share))([-_.\/]|$)/i;

const MIN_WIDTH = 400;
const MIN_HEIGHT = 200;
/** Square images below this are logos or avatars; real square posters are bigger. */
const MIN_SQUARE = 600;

/** Width and height from the first bytes of a PNG, JPEG, GIF or WebP, or null. */
export function imageSize(b: Buffer): { width: number; height: number } | null {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 10 && b.subarray(0, 4).toString() === 'GIF8') return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.length > 30 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') {
    const chunk = b.subarray(12, 16).toString();
    if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      // Start-of-frame markers carry the size (C0–CF except C4 DHT, C8 JPG, CC DAC).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

/** True when a picture of this size can be an event banner or poster (not a logo or icon). */
export function bannerSized(size: { width: number; height: number } | null): boolean {
  if (!size) return false;
  const { width, height } = size;
  if (width < MIN_WIDTH || height < MIN_HEIGHT) return false;
  const ratio = width / height;
  if (ratio > 0.8 && ratio < 1.25 && Math.max(width, height) < MIN_SQUARE) return false;
  // Thin strips (a header bar) aren't banners either.
  return ratio <= 5 && ratio >= 0.3;
}

export interface PageImageOptions {
  /** True when another listing already uses this picture (the site's default share card). */
  usedElsewhere: (imageUrl: string) => boolean;
  log?: (line: string) => void;
}

/** Image URLs a page offers for itself, best first: its schema.org Event image, then og:image / twitter:image. */
function pageImages(page: { meta: { image?: string }; events: Record<string, unknown>[] }, pageUrl: string): string[] {
  const out: string[] = [];
  const add = (v: unknown) => {
    const raw = typeof v === 'string' ? v : v && typeof v === 'object' && typeof (v as { url?: unknown }).url === 'string' ? (v as { url: string }).url : undefined;
    if (!raw) return;
    try {
      const u = new URL(raw, pageUrl).toString();
      if (/^https?:/.test(u) && !out.includes(u)) out.push(u);
    } catch {
      // not a URL
    }
  };
  for (const ev of page.events) for (const img of Array.isArray(ev.image) ? ev.image : [ev.image]) add(img);
  add(page.meta.image);
  return out;
}

/**
 * The event's own banner from its pages (the listing page, then the registration page), or
 * null. Each page costs one request and each image one download, all through the polite client.
 */
export async function findPageImage(http: Http, pageUrls: (string | undefined)[], opts: PageImageOptions): Promise<{ url: string; page: string } | null> {
  const pages = [...new Set(pageUrls.filter((u): u is string => Boolean(u && /^https?:\/\//.test(u))))]
    .filter((u) => !SKIP_HOSTS.test(hostOf(u)) && !SKIP_PATHS.test(u))
    .slice(0, 2);
  for (const pageUrl of pages) {
    let page;
    try {
      page = await http.fetchHtml(pageUrl, { retries: 1, timeoutMs: 20_000, maxBytes: 3 * 1024 * 1024 });
    } catch (err) {
      opts.log?.(`image: could not read ${hostOf(pageUrl)} for a banner (${errorMessage(err).slice(0, 120)})`);
      continue;
    }
    for (const img of pageImages(page, page.url).slice(0, 3)) {
      if (/\.svg(\?|$)/i.test(img) || isPlaceholderImage(img) || GENERIC_NAME.test(new URL(img).pathname) || opts.usedElsewhere(img)) continue;
      try {
        const { data } = await downloadImage(http, img);
        if (bannerSized(imageSize(data))) return { url: img, page: page.url };
      } catch {
        // unreachable or not an image: try the next one
      }
    }
  }
  return null;
}
