// The onboarding mail sequence. Pure data and date maths so the admin page can
// preview it and the server can schedule it without touching the database.
//
// Cadence: the welcome mail goes out as soon as someone signs in, then one mail a
// day for five more days, then three more at three-day gaps. Sends land at 09:00
// IST so they arrive with the morning coffee, not at 2am.

export type MailSequenceKind = 'welcome' | 'daily' | 'nurture';

export interface MailSequenceStep {
  id: string;
  /** Days after the sign-in day. 0 is sent immediately. */
  dayOffset: number;
  kind: MailSequenceKind;
  subject: string;
  text: string;
  /** Button added by the sender; the server turns the path into an absolute URL. */
  action?: { label: string; path: string };
}

export const MAIL_SEQUENCE: readonly MailSequenceStep[] = [
  {
    id: 'welcome',
    dayOffset: 0,
    kind: 'welcome',
    subject: 'Welcome to HackathonFinder, {{name}}',
    text: [
      'Hi {{name}},',
      '',
      'You’re in. Welcome to HackathonFinder.',
      '',
      'We keep every hackathon we can find in one place — dates, prizes, eligibility and the official registration link — so you can stop scrolling and start building.',
      '',
      'Start with one small thing today: open the hackathon list, filter by your city, and save one event you would actually attend. We’ll remind you before it closes.',
      '',
      'Over the next few days we’ll send a short note with one useful thing you can do. After that, we’ll only show up when there is something worth your time.',
      '',
      'See you inside,',
      'Team HackathonFinder',
    ].join('\n'),
    action: { label: 'Browse hackathons', path: '/hackathons' },
  },
  {
    id: 'find-your-event',
    dayOffset: 1,
    kind: 'daily',
    subject: 'Find a hackathon that fits you',
    text: [
      'Hi {{name}},',
      '',
      'The best hackathon is the one you can actually join. Here is the fastest way to find yours:',
      '',
      '1. Open the hackathon list.',
      '2. Filter by your city, or choose Online if you would rather build from home.',
      '3. Check the deadline first, then the team size and eligibility.',
      '4. Save the ones you like. We will remind you before registration closes.',
      '',
      'You do not need a perfect profile or a big team to start. Pick one event and give it a shot.',
    ].join('\n'),
    action: { label: 'Open the hackathon list', path: '/hackathons' },
  },
  {
    id: 'check-before-registering',
    dayOffset: 2,
    kind: 'daily',
    subject: 'Before you register, check these 3 things',
    text: [
      'Hi {{name}},',
      '',
      'A hackathon can look perfect until you read the fine print. Before you register, check:',
      '',
      '• Deadline: is registration still open? The page shows the exact date and time.',
      '• Eligibility: is it open to students, professionals, or only a specific college?',
      '• Team size: can you join alone, or do you need a team before you register?',
      '',
      'It takes two minutes and saves a lot of disappointment.',
    ].join('\n'),
    action: { label: 'See what’s closing soon', path: '/closing-soon' },
  },
  {
    id: 'find-a-team',
    dayOffset: 3,
    kind: 'daily',
    subject: 'Don’t build alone',
    text: [
      'Hi {{name}},',
      '',
      'Going to a hackathon alone is fine. Going with the right people is better.',
      '',
      'Our Team Finder lets you post what you are building and what kind of teammate you need — a designer, a backend developer, a presenter, or someone who has done this before.',
      '',
      'You can also join the community and ask. Most people are happy to team up; they just have not met you yet.',
    ].join('\n'),
    action: { label: 'Find a team', path: '/teams' },
  },
  {
    id: 'beginner-start',
    dayOffset: 4,
    kind: 'daily',
    subject: 'Never done a hackathon? Start here',
    text: [
      'Hi {{name}},',
      '',
      'You do not need to have won anything to call yourself a builder.',
      '',
      'Start with a beginner-friendly hackathon. These events usually welcome first-timers, explain the rules clearly, and care more about what you learn than what you ship.',
      '',
      'A simple rule: pick a problem you understand, build the smallest version that works, and finish the demo. That is already more than most people do.',
    ].join('\n'),
    action: { label: 'Browse beginner-friendly hackathons', path: '/beginner-friendly-hackathons' },
  },
  {
    id: 'checklist',
    dayOffset: 5,
    kind: 'daily',
    subject: 'Your 10-minute hackathon checklist',
    text: [
      'Hi {{name}},',
      '',
      'Here is the short checklist we wish every first-timer had:',
      '',
      '• Read the problem statement, not just the title.',
      '• Check the submission format and deadline.',
      '• Decide what your demo will show before you start building.',
      '• Keep one person free to write and present.',
      '• Submit early. A working demo beats a perfect idea that is still on your laptop.',
      '',
      'Save this one for your next event.',
    ].join('\n'),
    action: { label: 'How HackathonFinder works', path: '/how-it-works' },
  },
  {
    id: 'picked-for-you',
    dayOffset: 8,
    kind: 'nurture',
    subject: 'Fresh hackathons picked for you',
    text: [
      'Hi {{name}},',
      '',
      'Here are a few open hackathons that look worth your time right now:',
      '',
      '{{hackathons}}',
      '',
      'New events are added every day. If none of these fit, open the full list and change the filters.',
    ].join('\n'),
    action: { label: 'See all hackathons', path: '/hackathons' },
  },
  {
    id: 'closing-soon',
    dayOffset: 11,
    kind: 'nurture',
    subject: 'Closing soon: don’t miss these',
    text: [
      'Hi {{name}},',
      '',
      'A quick nudge before these close:',
      '',
      '{{hackathons}}',
      '',
      'If one of them is on your list, register now. If not, keep an eye on the closing-soon page — the best opportunities often show up late.',
    ].join('\n'),
    action: { label: 'See what’s closing soon', path: '/closing-soon' },
  },
  {
    id: 'first-build',
    dayOffset: 14,
    kind: 'nurture',
    subject: 'Your first build is closer than you think',
    text: [
      'Hi {{name}},',
      '',
      'That is the end of our starter notes. You now know where to find hackathons, how to check them, and how to find a team.',
      '',
      'One last thing: your first hackathon does not need to be perfect. Register, show up, build something small, and finish. The next one gets easier.',
      '',
      'When you win something, add it to your profile. Future teammates will find you.',
    ].join('\n'),
    action: { label: 'Add a win to your profile', path: '/wins' },
  },
];

export const MAIL_SEQUENCE_LENGTH = MAIL_SEQUENCE.length;
export const MAIL_SEND_HOUR_IST = 9;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

export function stepById(id: string): (MailSequenceStep & { index: number }) | undefined {
  const index = MAIL_SEQUENCE.findIndex((step) => step.id === id);
  return index === -1 ? undefined : { ...MAIL_SEQUENCE[index], index };
}

/** Midnight in India for the day the person was enrolled. IST has no daylight saving. */
export function istStartOfDay(date: Date): Date {
  const shifted = date.getTime() + IST_OFFSET_MS;
  return new Date(Math.floor(shifted / DAY_MS) * DAY_MS - IST_OFFSET_MS);
}

/**
 * When step `index` should go out. The first step is immediate; every other step
 * is 09:00 IST on its day (day 1, day 2 …), counted from the sign-in day.
 */
export function scheduledAtForStep(index: number, startedAt: Date): Date | null {
  const step = MAIL_SEQUENCE[index];
  if (!step) return null;
  if (index === 0) return new Date(startedAt);
  return new Date(istStartOfDay(startedAt).getTime() + step.dayOffset * DAY_MS + MAIL_SEND_HOUR_IST * 60 * 60 * 1000);
}
