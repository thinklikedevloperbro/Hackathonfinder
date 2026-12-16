// Prewritten admin emails. Safe to import in both the browser and the server.
// Use {{name}} (first name) and {{handle}} in any subject or body.

export interface MailTemplate {
  id: string;
  label: string;
  description: string;
  subject: string;
  text: string;
  /** Button added by the sender; the server turns the path into an absolute URL. */
  action?: { label: string; path: string };
}

export const MAIL_TEMPLATES = [
  {
    id: 'welcome',
    label: 'Welcome / thank you',
    description: 'A short thank-you note sent when someone first joins.',
    subject: 'Welcome to HackathonFinder 🎉',
    text: [
      'Hi {{name}},',
      '',
      'Thank you for joining HackathonFinder. We’re glad you’re here.',
      '',
      'We bring hackathons from across India into one place, with dates, prizes and official links, so you can spend less time searching and more time building. Save the ones you like and we’ll remind you before registration closes.',
      '',
      'Have a look around, and good luck with your next build!',
      '',
      'The HackathonFinder team',
    ].join('\n'),
    action: { label: 'Explore hackathons', path: '/hackathons' },
  },
  {
    id: 'intro',
    label: 'Intro to HackathonFinder',
    description: 'What the site does and the three things to try first.',
    subject: 'Here’s how HackathonFinder works',
    text: [
      'Hi {{name}},',
      '',
      'A quick guide to getting the most out of HackathonFinder:',
      '',
      '1. Browse upcoming hackathons and filter by city, format, prizes and deadlines.',
      '2. Save a hackathon to keep it on your tracker and get a reminder before registration closes.',
      '3. Use Team Finder to meet teammates, or post in the community if you have a question.',
      '',
      'Everything is free. You can also choose which emails you get in Settings.',
      '',
      'The HackathonFinder team',
    ].join('\n'),
    action: { label: 'See how it works', path: '/how-it-works' },
  },
  {
    id: 'deadlines',
    label: 'Upcoming deadlines',
    description: 'A nudge to look at what is closing soon.',
    subject: 'Your next hackathon could be closer than you think',
    text: [
      'Hi {{name}},',
      '',
      'New hackathons are added every week. Some close registration with only a few days’ notice, so it pays to look early.',
      '',
      'Open the upcoming list, save the ones that interest you, and we’ll send a reminder before the deadline.',
      '',
      'The HackathonFinder team',
    ].join('\n'),
    action: { label: 'See upcoming hackathons', path: '/new-hackathons' },
  },
  {
    id: 'team',
    label: 'Find a team',
    description: 'Invite members to try Team Finder and the community.',
    subject: 'Looking for teammates? Try Team Finder',
    text: [
      'Hi {{name}},',
      '',
      'Great projects usually start with the right people. On HackathonFinder you can post what you’re looking for, answer other students’ requests and chat before the event.',
      '',
      'It works for solo builders too: tell people what you want to learn and someone will find you. {{handle}} is your profile link, so share it with a teammate.',
      '',
      'The HackathonFinder team',
    ].join('\n'),
    action: { label: 'Find a team', path: '/teams' },
  },
  {
    id: 'submit',
    label: 'List your hackathon',
    description: 'For organizers: submit an event for free.',
    subject: 'Hosting a hackathon? List it for free',
    text: [
      'Hi {{name}},',
      '',
      'If you’re organizing a hackathon, you can add it to HackathonFinder yourself. Add the official link, dates and prize details, and our team will review it before it goes live.',
      '',
      'Students find events by city, theme and deadline, so a complete listing gets seen by the right people.',
      '',
      'The HackathonFinder team',
    ].join('\n'),
    action: { label: 'Submit an event', path: '/submit' },
  },
] as const satisfies readonly MailTemplate[];

export type MailTemplateId = (typeof MAIL_TEMPLATES)[number]['id'];

export function isMailTemplateId(value: string): value is MailTemplateId {
  return MAIL_TEMPLATES.some((t) => t.id === value);
}

/** Personalises a subject or body. Unknown placeholders are left alone. */
export function personalize(text: string, user: { name?: string | null; handle?: string | null }): string {
  // A name is user-typed: it must never contain placeholders ({{hackathons}}, {{handle}}) or
  // markup that a later step would expand, so only letters, digits and simple punctuation stay.
  const first = (user.name ?? '').trim().split(/\s+/)[0] ?? '';
  // A first word with anything but letters, digits and . ' ’ - isn't a name: use the handle instead.
  const safeFirst = /^[\p{L}\p{M}\p{N}.'’-]{1,40}$/u.test(first) ? first : '';
  const safeHandle = /^[a-z0-9-]{1,30}$/.test(user.handle ?? '') ? user.handle : '';
  const firstName = safeFirst || safeHandle || 'there';
  const handle = safeHandle ? `@${safeHandle}` : 'your profile';
  // One pass, so a substituted value is never scanned for placeholders again.
  return text.replace(/\{\{(name|handle)\}\}/g, (_m, key: string) => (key === 'name' ? firstName : handle));
}

export function templateById(id: string): MailTemplate | undefined {
  return MAIL_TEMPLATES.find((t) => t.id === id);
}
