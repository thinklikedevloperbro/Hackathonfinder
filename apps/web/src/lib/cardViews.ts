'use client';

/**
 * Anonymous "opened three hackathons" gate.
 *
 * One localStorage record keeps the distinct listing slugs a signed-out visitor has opened and
 * whether the login prompt has already been shown. Counting distinct slugs (rather than raw
 * clicks) means a double-click or a visit back to the same card does not use up the allowance.
 * The "shown" flag is written the moment we decide to prompt, so closing the modal, navigating
 * away, or reloading can never bring it back.
 */

export const CARD_VIEW_LIMIT = 3;

const STORAGE_KEY = 'hf_card_views_v1';

export interface CardViewState {
  slugs: string[];
  promptShown: boolean;
}

/** Always a fresh object: callers add slugs to it, so it must never be shared. */
const empty = (): CardViewState => ({ slugs: [], promptShown: false });

function store(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function save(state: CardViewState): void {
  try {
    store()?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be blocked (private mode); the gate then stays in memory for this page view.
  }
}

/** The current state, tolerant of old or hand-edited values in localStorage. */
export function readCardViews(): CardViewState {
  let raw: string | null = null;
  try {
    raw = store()?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return empty();
  }
  if (!raw) return empty();
  try {
    const parsed = JSON.parse(raw) as Partial<CardViewState>;
    const slugs = Array.isArray(parsed.slugs)
      ? parsed.slugs.filter((slug): slug is string => typeof slug === 'string' && slug.length > 0)
      : [];
    return { slugs, promptShown: parsed.promptShown === true };
  } catch {
    return empty();
  }
}

/**
 * Record a listing opened by a signed-out visitor.
 * Returns the number of distinct listings seen and whether this is the one prompt-worthy click.
 */
export function recordCardView(slug: string): { views: number; shouldPrompt: boolean } {
  if (!slug) return { views: 0, shouldPrompt: false };
  const state = readCardViews();
  if (!state.slugs.includes(slug)) state.slugs = [...state.slugs, slug];
  save(state);
  const views = state.slugs.length;
  return {
    views,
    shouldPrompt: !state.promptShown && views >= CARD_VIEW_LIMIT,
  };
}

/** Call before rendering the modal: the prompt is a one-time event, even if it is dismissed. */
export function markPromptShown(): void {
  save({ ...readCardViews(), promptShown: true });
}

/** For tests and support: start the anonymous view count over. */
export function resetCardViews(): void {
  try {
    store()?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
