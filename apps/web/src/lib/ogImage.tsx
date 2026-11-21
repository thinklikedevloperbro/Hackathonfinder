import { ImageResponse } from 'next/og';
import { BRAND_MARK_DATA_URI, BRAND_YELLOW } from '@/lib/brand';

export const OG_SIZE = { width: 1200, height: 630 };

// The night-station palette from globals.css: soot canopy, lamplight text, signboard yellow.
const CANOPY = '#0e0d0b';
const INK = '#f4eee2';
const MUTED = '#a09788';
const BOARD_TEXT = '#16130f';
const ACCENT = '#c8261d';

/** The share card used by social sites and chat apps: the ticket mark and signboard on the dark canopy. */
export function ogCard({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: CANOPY, padding: '64px 72px 76px', color: INK, fontFamily: 'sans-serif', position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not to the page */}
          <img src={BRAND_MARK_DATA_URI} width={84} height={84} alt="" />
          {/* The station signboard: yellow plate, black inset rule, as in the site's logo. */}
          <div style={{ display: 'flex', background: BRAND_YELLOW, borderRadius: 6, padding: 5 }}>
            <div style={{ display: 'flex', border: `3px solid ${BOARD_TEXT}`, borderRadius: 3, padding: '10px 18px', fontSize: 34, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase', color: BOARD_TEXT }}>
              Hackathon<span style={{ color: ACCENT }}>Finder</span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 26, fontWeight: 700, color: BRAND_YELLOW, textTransform: 'uppercase', letterSpacing: 3 }}>{eyebrow}</div>
          <div style={{ fontSize: title.length > 60 ? 56 : 68, fontWeight: 800, lineHeight: 1.08 }}>{title}</div>
          {subtitle && <div style={{ fontSize: 28, color: MUTED, lineHeight: 1.35 }}>{subtitle}</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26, color: MUTED }}>
          <span>hackathonfinder.in</span>
          <span>Every hackathon. One place.</span>
        </div>
        {/* The yellow platform edge along the bottom, as under the site's navbar. */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 12, background: BRAND_YELLOW }} />
      </div>
    ),
    OG_SIZE
  );
}
