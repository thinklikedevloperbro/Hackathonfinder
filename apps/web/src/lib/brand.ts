/**
 * The HackathonFinder mark: a yellow admit-one ticket with an H, on a black tile.
 * Traced on a 640 grid from public/brand/hackathonfinder-icon.png, the master artwork.
 * scripts/brand-icons.py draws the favicons and app icons from the same shapes, so
 * update both together if the artwork changes.
 */
export const BRAND_YELLOW = '#ffc629';
export const BRAND_BLACK = '#000000';

/** Ticket outline with the H and the perforation as holes: draw with fill-rule evenodd. */
export const BRAND_MARK_PATH =
  'M70 141H384L415.5 195L447 141H569A40 40 0 0 1 609 181V253.5A66 66 0 0 0 609 385.5V458A40 40 0 0 1 569 498H447L415.5 444L384 498H70A40 40 0 0 1 30 458V385.5A66 66 0 0 0 30 253.5V181A40 40 0 0 1 70 141ZM159 228h40V303H276V228h40V410h-40V335H199V410h-40ZM409 212h14v42h-14ZM409 270h14v42h-14ZM409 328h14v42h-14ZM409 386h14v42h-14Z';

/** The mark as a standalone SVG, for places that need an image source (share cards). */
export const BRAND_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><rect width="640" height="640" rx="64" fill="${BRAND_BLACK}"/><path fill="${BRAND_YELLOW}" fill-rule="evenodd" d="${BRAND_MARK_PATH}"/></svg>`;

export const BRAND_MARK_DATA_URI = `data:image/svg+xml,${encodeURIComponent(BRAND_MARK_SVG)}`;
