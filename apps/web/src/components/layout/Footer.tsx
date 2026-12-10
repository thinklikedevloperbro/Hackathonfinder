import Link from 'next/link';
import { CITIES, THEMES } from '@hackathonfinder/shared';
import { Logo } from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import ConsentSettingsLink from '@/components/consent/ConsentSettingsLink';
import CopyrightYear from './CopyrightYear';
import CurrencyPicker from './CurrencyPicker';
import { activeSocials, siteConfig } from '@/data/siteConfig';
import FooterChristmasScene from '@/components/christmas/FooterChristmasScene';
import { cn } from '@/lib/cn';
import { getSiteTheme } from '@/server/siteTheme';

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { href: '/hackathons', label: 'All hackathons' },
      { href: '/near-me', label: 'Hackathons near me' },
      { href: '/online-hackathons', label: 'Online hackathons' },
      { href: '/in-person-hackathons', label: 'In-person hackathons' },
      { href: '/free-hackathons', label: 'Free hackathons' },
      { href: '/hackathons-with-prizes', label: 'With prizes' },
      { href: '/beginner-friendly-hackathons', label: 'For beginners' },
      { href: '/closing-soon', label: 'Closing soon' },
      { href: '/events', label: 'Coding & tech events' },
      { href: '/calendar', label: 'Calendar' },
      { href: '/saved', label: 'Saved' },
    ],
  },
  {
    title: 'Cities',
    links: [...CITIES.slice(0, 6).map((c) => ({ href: `/cities/${c.slug}`, label: c.name })), { href: '/cities', label: 'All cities' }],
  },
  {
    title: 'Themes',
    links: THEMES.slice(0, 6).map((t) => ({ href: `/themes/${t.slug}`, label: t.name })),
  },
  {
    title: 'Community',
    links: [
      { href: '/community', label: 'Discussions' },
      { href: '/teams', label: 'Team Finder' },
      { href: '/wins', label: 'Winning stories' },
      { href: '/profile', label: 'My events' },
      { href: '/blog', label: 'Blog & guides' },
      { href: '/news', label: 'News & trends' },
      { href: siteConfig.social.whatsapp, label: 'WhatsApp community' },
      { href: '/submit', label: 'Submit a hackathon' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About' },
      { href: '/how-it-works', label: 'How it works' },
      { href: '/organizers', label: 'For organizers' },
      { href: `mailto:${siteConfig.supportEmail}`, label: 'Email support' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
];

type SocialId = 'instagram' | 'whatsapp' | 'discord' | 'twitter' | 'linkedin' | 'github' | 'facebook' | 'telegram';

function SocialLogo({ id }: { id: SocialId }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (id) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cls} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2.2 21.8l4.94-1.3A9.92 9.92 0 1 0 12.04 2Zm5.78 14.03c-.24.68-1.4 1.3-1.94 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.8-4.2-4.94-4.4-.15-.2-1.18-1.57-1.18-3 0-1.42.74-2.12 1-2.41.27-.29.58-.36.77-.36h.56c.18 0 .42-.07.66.5.24.59.83 2.02.9 2.17.07.15.12.33.02.52-.1.2-.15.32-.29.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.77 1.27 1.65 2.05 1.14 1.01 2.09 1.33 2.39 1.48.29.14.47.12.64-.08.18-.2.74-.86.94-1.16.19-.3.39-.25.66-.15.27.1 1.71.81 2 .95.3.15.49.22.56.34.08.13.08.73-.17 1.41Z" />
        </svg>
      );
    case 'discord':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
          <path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.26a18.27 18.27 0 0 0-5.46 0 12.64 12.64 0 0 0-.62-1.26.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.89 1.52.07.07 0 0 0-.03.03C.53 9.04-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.9.08.08 0 0 1-.01-.12c.13-.1.25-.2.37-.3a.07.07 0 0 1 .08-.01c3.93 1.8 8.18 1.8 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.3a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.9a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
        </svg>
      );
    case 'twitter':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
          <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
    case 'github':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
          <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
        </svg>
      );
    default:
      return null;
  }
}

const SOCIALS = activeSocials<{ id: SocialId; href: string; label: string }>([
  { id: 'instagram', href: siteConfig.social.instagram, label: 'Instagram' },
  { id: 'whatsapp', href: siteConfig.social.whatsapp, label: 'WhatsApp' },
  { id: 'discord', href: siteConfig.social.discord, label: 'Discord' },
  { id: 'twitter', href: siteConfig.social.twitter, label: 'Twitter' },
  { id: 'linkedin', href: siteConfig.social.linkedin, label: 'LinkedIn' },
  { id: 'github', href: siteConfig.social.github, label: 'GitHub' },
  { id: 'facebook', href: siteConfig.social.facebook, label: 'Facebook' },
  { id: 'telegram', href: siteConfig.social.telegram, label: 'Telegram' },
]);

export default async function Footer() {
  // The tree, sleigh and snow only show in the Christmas theme (switched in /admin/settings).
  const christmas = (await getSiteTheme()) === 'christmas';
  return (
    // End of the line: a dark band under the canopy, with the track running across the top.
    <footer data-theme="dark" className={cn('relative bg-surface text-ink', christmas && 'overflow-hidden')}>
      <div className="rail-track relative z-10 opacity-80" aria-hidden="true" />
      {christmas && <FooterChristmasScene />}
      <div className="container-page relative z-10 grid gap-10 pb-12 pt-12 lg:grid-cols-[1.1fr_3fr]">
        <div className="space-y-5">
          <Logo size="lg" mark />
          <p className="max-w-xs text-[15px] leading-6 text-muted">
            {siteConfig.tagline} We find hackathons across the internet so you can spend your time building, not searching.
          </p>
          <div className="space-y-1">
            <a href={`mailto:${siteConfig.email}`} className="inline-block font-mono text-sm text-board hover:underline">
              {siteConfig.email}
            </a>
            <a href={`mailto:${siteConfig.supportEmail}`} className="block font-mono text-xs text-muted hover:text-board hover:underline">
              Support: {siteConfig.supportEmail}
            </a>
          </div>
          {SOCIALS.length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-2.5 pt-1">
              {SOCIALS.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-display text-[15px] font-semibold uppercase tracking-[0.06em] text-muted transition-colors hover:text-board"
                  >
                    <SocialLogo id={s.id} />
                    <span>{s.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
          {COLUMNS.map((col, i) => (
            <div key={col.title}>
              <h3 className="mb-3 flex items-center gap-2 font-display text-[15px] font-bold uppercase tracking-[0.08em] text-ink">
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[3px] bg-board px-1 font-display text-[13px] font-extrabold text-navy" aria-hidden="true">
                  {i + 1}
                </span>
                {col.title}
              </h3>
              <ul className="space-y-1">
                {col.links.map((link) => (
                  <li key={link.href}>
                    {/* py-1 gives each link a comfortable tap height on phones. */}
                    <Link href={link.href} className="inline-block py-1 text-sm text-muted transition-colors hover:text-board">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 border-t border-line">
        {/* Text above, controls below, side by side once both fit on one line. In the Christmas
            theme the right padding keeps them clear of the tree in the corner, and the bottom
            padding leaves room for the snow. */}
        <div
          className={cn(
            'container-page flex flex-col gap-3 text-xs text-muted',
            christmas
              ? 'pb-10 pt-5 sm:pb-11 sm:pr-40 lg:pr-48 xl:flex-row xl:items-center xl:justify-between xl:gap-10 2xl:pr-0'
              : 'py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10'
          )}
        >
          <p className="min-w-0">
            © <CopyrightYear initial={new Date().getFullYear()} /> {siteConfig.domain}. Founded by{' '}
            <Link href="/about#founder" className="underline-offset-2 hover:text-ink hover:underline">
              {siteConfig.founder.name}
            </Link>
            ,{' '}
            <Link href="/about#co-founder" className="underline-offset-2 hover:text-ink hover:underline">
              {siteConfig.coFounder.name}
            </Link>{' '}
            and{' '}
            <Link href="/about#team-title" className="underline-offset-2 hover:text-ink hover:underline">
              Suresh Patel
            </Link>
            . We link to official organizer pages; always check details before you register.
          </p>
          <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-2', christmas ? 'pr-24 sm:pr-0 xl:shrink-0' : 'lg:shrink-0')}>
            <ConsentSettingsLink className="py-1 underline-offset-2 transition-colors hover:text-ink hover:underline" />
            <CurrencyPicker />
            <div className="flex items-center gap-2">
              <span className="font-mono uppercase tracking-[0.14em]">Day / night</span>
              <ThemeToggle
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink/70 transition-colors hover:border-board hover:text-board"
                iconClassName="h-4 w-4"
              />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
