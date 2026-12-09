// Contact details, founders and social links. An empty link means we don't have that
// channel yet; it is hidden everywhere (see activeSocials).
export const siteConfig = {
  name: 'HackathonFinder',
  domain: 'HackathonFinder.in',
  tagline: 'Every hackathon. One place.',
  // Kept under ~160 characters: this is the meta description on the home page.
  description:
    'Find hackathons online and near you from Unstop, Devfolio, Devpost, MLH and more. Search by city, theme, deadline, team size and prize. Free for students.',
  url: 'https://www.hackathonfinder.in',
  /** Public contact shown across the site and used as the Reply-To on automated mail. */
  email: 'hello@hackathonfinder.in',
  /** Support inbox shown in the footer and on legal pages. */
  supportEmail: 'support@hackathonfinder.in',
  /** When the site went live; used in structured data. */
  foundingDate: '2026-10',
  founder: {
    name: 'Rohit Jadhav',
    role: 'Founder',
    email: 'rohit@hackathonfinder.in',
    instagram: 'https://www.instagram.com/dev.by.rohit/',
    instagramHandle: 'dev.by.rohit',
    linkedin: 'https://www.linkedin.com/in/rohit-jadhav94/',
    github: 'https://github.com/rohit94r',
  },
  coFounder: {
    name: 'Yash Desai',
    role: 'Co-founder',
    email: 'yash@hackathonfinder.in',
    linkedin: 'https://www.linkedin.com/in/yash-desai-1aa9b5310/',
    github: 'https://github.com/yassudicoder',
    website: 'https://the-open-box.vercel.app/',
  },
  social: {
    instagram: 'https://www.instagram.com/hackathonfinder.in?utm_source=ig_web_button_share_sheet&jplx=ZDNlZDc0MzIxNw==',
    twitter: 'https://x.com/hackathonfinder',
    linkedin: 'https://www.linkedin.com/in/rohit-jadhav94/',
    github: 'https://github.com/rohit94r',
    facebook: '',
    telegram: '',
    whatsapp: 'https://chat.whatsapp.com/ICAolRSHS1uFcAOYTTv1bd',
    discord: 'https://discord.gg/NTgsH3xJC',
  },
  /** WhatsApp group per city slug. Cities without one show as "starting soon". */
  cityGroups: {} as Record<string, string>,
};

export type SocialKey = keyof typeof siteConfig.social;

/** True for a real link (not empty or a "#" placeholder). */
export const isLiveLink = (href: string | undefined | null): href is string => Boolean(href && href !== '#');

/** The social channels that exist, in the order given. */
export function activeSocials<T extends { href: string }>(items: T[]): T[] {
  return items.filter((i) => isLiveLink(i.href));
}

/** Every profile that belongs to HackathonFinder or its founder (schema.org sameAs). */
export const sameAs = [...new Set(Object.values(siteConfig.social).filter(isLiveLink).filter((u) => !u.includes('chat.whatsapp.com')))];
