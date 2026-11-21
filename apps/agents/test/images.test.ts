import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import { isTechEventTitle } from '@hackathonfinder/ai';
import { bannerSized, findPageImage, imageSize } from '../src/enrich/pageImage';
import { validate } from '../src/pipeline/validate';
import { normalize } from '../src/pipeline/normalize';
import type { Connector } from '../src/types';
import { fakeHttp } from './helpers';

const png = (width: number, height: number) => PNG.sync.write(new PNG({ width, height }));

describe('banner discovery', () => {
  it('reads the size of PNG, JPEG, GIF and WebP images', () => {
    expect(imageSize(png(1200, 630))).toEqual({ width: 1200, height: 630 });
    // A minimal JPEG: SOI, an APP0 segment, then SOF0 with height 400 and width 800.
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x90, 0x03, 0x20, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(imageSize(jpeg)).toEqual({ width: 800, height: 400 });
    const gif = Buffer.concat([Buffer.from('GIF89a'), Buffer.from([0x20, 0x03, 0x58, 0x02]), Buffer.alloc(4)]);
    expect(imageSize(gif)).toEqual({ width: 800, height: 600 });
    expect(imageSize(Buffer.from('<html>not an image</html>'))).toBeNull();
  });

  it('takes banners and posters, never logos, icons or thin strips', () => {
    expect(bannerSized({ width: 1200, height: 630 })).toBe(true);
    expect(bannerSized({ width: 1080, height: 1350 })).toBe(true);
    expect(bannerSized({ width: 1080, height: 1080 })).toBe(true);
    expect(bannerSized({ width: 512, height: 512 })).toBe(false);
    expect(bannerSized({ width: 300, height: 160 })).toBe(false);
    expect(bannerSized({ width: 2400, height: 300 })).toBe(false);
  });

  const page = (og: string) => `<html><head><meta property="og:image" content="${og}"></head><body>Event</body></html>`;

  it('finds the banner on the event page, skipping logos and pictures other listings already use', async () => {
    const http = fakeHttp({
      'https://college.example/hackfest': () => new Response(page('/img/hackfest-2026.png'), { headers: { 'content-type': 'text/html' } }),
      'https://college.example/img/hackfest-2026.png': () => new Response(png(1200, 630), { headers: { 'content-type': 'image/png' } }),
      'https://college.example/logo-page': () => new Response(page('/assets/logo.png'), { headers: { 'content-type': 'text/html' } }),
      'https://college.example/default-card': () => new Response(page('/share/card.png'), { headers: { 'content-type': 'text/html' } }),
      'https://college.example/tiny': () => new Response(page('/img/tiny.png'), { headers: { 'content-type': 'text/html' } }),
      'https://college.example/img/tiny.png': () => new Response(png(256, 256), { headers: { 'content-type': 'image/png' } }),
    });
    const none = { usedElsewhere: () => false };
    expect(await findPageImage(http, ['https://college.example/hackfest'], none)).toEqual({ url: 'https://college.example/img/hackfest-2026.png', page: 'https://college.example/hackfest' });
    expect(await findPageImage(http, ['https://college.example/logo-page'], none)).toBeNull();
    expect(await findPageImage(http, ['https://college.example/tiny'], none)).toBeNull();
    expect(await findPageImage(http, ['https://college.example/default-card'], { usedElsewhere: (u) => u.endsWith('/share/card.png') })).toBeNull();
    // Social posts and form builders are never read for a banner.
    expect(await findPageImage(http, ['https://www.instagram.com/p/abc/', 'https://forms.gle/xyz'], none)).toBeNull();
  });
});

describe('tech events', () => {
  it('tells DevFests, meetups and conferences from hackathons and from non-tech events', () => {
    for (const t of ['DevFest Pune 2026', 'Google I/O Extended Bengaluru', 'AI Meetup Bengaluru', 'PyCon India 2026', 'Kubernetes Community Day Pune', 'GenAI Workshop for Students', 'Tech Talk: Rust in Production', 'SIH 2026 Finalist Webinar: From Shortlisting to Grand Finale', 'Hackathon Prep Webinar', '[Pre-DevFest] Startup Founders Mixer'])
      expect(isTechEventTitle(t), t).toBe(true);
    for (const t of ['DevFest Hackathon 2026', 'Smart India Hackathon', 'AI Challenge 2026', 'Founders Mixer Mumbai', 'Yoga Workshop', 'Marketing Summit 2026', 'Diwali Cultural Fest', 'AI, SaaS & Deeptech Founders Meetup', 'Bengaluru Meetup: AI in B2B Marketing & FIRE Goals for Founders', 'Algo Trading + AI for beginners| Zerodha Bootcamp', 'AI X GPU Pre Summit : AI leaders Connect', 'AI Community Mixer 2.0'])
      expect(isTechEventTitle(t), t).toBe(false);
  });

  const connector = { slug: 'web', name: 'Web', kind: 'search', trust: 0.6, extract: 'missing', defaultSchedule: '', description: '', fetch: async () => [] } as unknown as Connector;
  const now = new Date('2026-11-21T12:00:00+05:30');
  const draft = (title: string, extra: Record<string, unknown>) =>
    normalize({ url: 'https://gdg.example/e/1', title, text: title, imageUrls: [], data: { title, registrationUrl: 'https://gdg.example/e/1', startDate: '2026-12-06T10:00:00+05:30', endDate: '2026-12-06T18:00:00+05:30', registrationDeadline: '2026-12-05T23:59:00+05:30', ...extra } }, connector, { now });

  it('types a DevFest as a tech event and lists it in person in India, or online when run from India', () => {
    const devfest = draft('DevFest Pune 2026', { mode: 'offline', city: 'Pune', country: 'India' });
    expect(devfest.type).toBe('tech-event');
    expect(validate(devfest, now, { isNew: true })).toEqual({ ok: true });
    expect(validate(draft('AI Meetup Online', { mode: 'online', country: 'Global' }), now, { isNew: true })).toMatchObject({ ok: false, reason: 'online tech event not run from India' });
    expect(validate(draft('GDG Pune Study Jam', { mode: 'online', country: 'India' }), now, { isNew: true })).toEqual({ ok: true });
    expect(draft('DevFest Hackathon 2026', { mode: 'online' }).type).toBe('hackathon');
    // Names lose emoji and a tacked-on call to action.
    expect(draft('💜AI-SEC Community Summit', { mode: 'offline', city: 'Bengaluru' }).title).toBe('AI-SEC Community Summit');
    expect(draft('LightHouse Hackathon 2026 — Register by 25 Dec', { mode: 'online' }).title).toBe('LightHouse Hackathon 2026');
  });
});
