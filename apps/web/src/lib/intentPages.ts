import { cityName, prizeInInr, themeName } from '@hackathonfinder/shared';
import type { Filters } from './filters';
import { formatDay } from './format';
import type { HackathonView } from './hackathons';
import type { ListingCopy } from './listingCopy';

/**
 * The intent landing pages: /online-hackathons, /free-hackathons and friends.
 *
 * Each one is a real listing page (the same Explorer as /hackathons) with a fixed
 * filter, plus server-rendered copy and an FAQ. The copy is derived from the current
 * listings, so the page says something concrete and changes when the data does
 * instead of repeating one template across every URL.
 */

export type IntentSlug = 'online' | 'in-person' | 'free' | 'prizes' | 'beginner' | 'closing' | 'new' | 'tech';

export interface IntentPage {
  path: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  heroTitle: string;
  heroAccent?: string;
  heroIntro: (count: number) => string;
  /** Filters fixed by the page; they stay out of the URL and out of the filter chips. */
  base: Partial<Filters>;
  /** What the ItemList in structured data is called. */
  jsonLdName: string;
  guides: { href: string; label: string }[];
  copy: (items: HackathonView[]) => ListingCopy;
}

const isOpen = (h: HackathonView) => h.status === 'open' || h.status === 'closing-soon';

const openEvents = (items: HackathonView[]) => items.filter(isOpen);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "a, b and c" without the serial comma. */
function join(values: string[]): string {
  if (values.length === 0) return '';
  if (values.length === 1) return values[0];
  return `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`;
}

const themesOf = (list: HackathonView[], limit = 3) =>
  [...new Set(list.flatMap((h) => h.themes))].slice(0, limit).map(themeName);

const citiesOf = (list: HackathonView[], limit = 3) =>
  [...new Set(list.filter((h) => h.mode !== 'online' && h.city).map((h) => h.cityName ?? h.city))]
    .slice(0, limit)
    .map((name) => (name ? name.charAt(0).toUpperCase() + name.slice(1) : name)) as string[];

function nextDeadline(list: HackathonView[]): HackathonView | undefined {
  return [...list].sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline))[0];
}

/** The shared closing paragraph: what to do next, in every page's own words. */
const howToStart = (topic: string) =>
  `Pick two or three events instead of one, note each registration deadline in the calendar, and register early: most organizers close applications before the build starts. New to ${topic}? The first-timer guide and the Team Finder board are the fastest way to go from interested to registered.`;

export const INTENT_PAGES: Record<IntentSlug, IntentPage> = {
  online: {
    path: '/online-hackathons',
    metaTitle: 'Online Hackathons {year}: Join From Anywhere',
    metaDescription:
      'Online hackathons open for registration now. Compare deadlines, themes, prizes and team sizes, and join from anywhere in India or abroad. Free to search.',
    keywords: ['online hackathons', 'online hackathons {year}', 'virtual hackathons', 'remote hackathons', 'online hackathons for students', 'international online hackathons'],
    heroTitle: 'Online',
    heroAccent: 'hackathons',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'hackathon')} you can join from anywhere ${count === 1 ? 'is' : 'are'} open for registration right now. No travel, no venue, no commute: just a laptop, a team and a deadline.`
        : 'No online hackathons are open at this moment. We check the major platforms twice a day, so new virtual events usually appear within a day of being announced.',
    base: { modes: ['online'] },
    jsonLdName: 'Online hackathons',
    guides: [
      { href: '/blog/free-online-hackathons-for-beginners', label: 'Free online hackathons for beginners' },
      { href: '/blog/online-vs-offline-hackathons', label: 'Online vs offline hackathons' },
      { href: '/teams', label: 'Find a remote team' },
    ],
    copy: (items) => {
      const open = openEvents(items).filter((h) => h.mode === 'online');
      const count = open.length;
      const themes = themesOf(open);
      const free = open.filter((h) => h.fee === 0).length;
      const beginner = open.filter((h) => h.beginnerFriendly).length;
      const next = nextDeadline(open);
      return {
        title: 'Online hackathons: what to expect',
        paragraphs: count
          ? [
              `${plural(count, 'online hackathon')} ${count === 1 ? 'is' : 'are'} open for registration right now${themes.length ? `, across ${join(themes)}` : ''}. ${free > 0 ? `${free} ${free === 1 ? 'is' : 'are'} free to enter` : 'Check the entry fee on each listing'}, and ${beginner > 0 ? `${beginner} ${beginner === 1 ? 'is' : 'are'} marked beginner friendly` : 'the beginner filter shows which ones suit first-timers'}. Online events remove the two biggest barriers for students: travel cost and geography.`,
              next
                ? `The next deadline is ${formatDay(next.registrationDeadline)}. Online events often run across several days and ask for a recorded demo and a public repository instead of a stage pitch, so block out the build window before you register.`
                : 'Online events often run across several days and ask for a recorded demo and a public repository instead of a stage pitch, so block out the build window before you register.',
              `Because there is no venue, the competition is wider: teams from other cities and countries enter the same tracks. Choose a narrow problem you can demo end to end, and read the submission rules carefully. ${howToStart('online hackathons')}`,
            ]
          : [
              'There are no online hackathons open in our listings right now. We check Devpost, Devfolio, Unstop, MLH and organizer pages twice a day, so a new virtual event usually appears within a day of being announced.',
              'In the meantime, the full hackathon list includes in-person and hybrid events, and the calendar shows every upcoming start date and registration deadline in one view.',
              'Organizing an online event? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'Are online hackathons free?',
            a:
              free > 0
                ? `Many are. ${free} of the ${count} open online events are free to enter right now. The fee filter on this page shows free events first, and each listing states the entry fee before you register.`
                : 'Some online hackathons are free and some charge a small entry fee. The fee filter on this page shows free events first, and every listing states the cost before you register.',
          },
          {
            q: 'Can I join an online hackathon from a small town?',
            a: 'Yes. Online hackathons have no location requirement, so you can enter from anywhere with a stable internet connection. You will usually need a laptop, a GitHub account, a video-call tool and a way to record your demo.',
          },
          {
            q: 'How do online hackathons judge projects?',
            a: 'Most ask for a short demo video, a repository and sometimes a written summary. Judges score the idea, how well the demo works, technical execution and the presentation. A clear three-minute video that shows the problem and the working flow usually beats a long list of unfinished features.',
          },
          {
            q: 'Do online hackathons give certificates?',
            a: 'Many do. A common pattern is a participation certificate for every team that submits a project, and merit certificates for winners and finalists. It is not universal, so check the rewards or prizes section of each listing before you register if a certificate matters to you.',
          },
        ],
      };
    },
  },

  'in-person': {
    path: '/in-person-hackathons',
    metaTitle: 'In-Person Hackathons {year}: Offline & Hybrid Events',
    metaDescription:
      'Offline and hybrid hackathons open for registration. Find in-person events by city, deadline, theme and prize, and meet builders near you.',
    keywords: ['in person hackathons', 'offline hackathons', 'hybrid hackathons', 'offline hackathons near me', 'college hackathons offline', 'hackathons in india offline'],
    heroTitle: 'In-person',
    heroAccent: 'hackathons',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'offline or hybrid hackathon')} ${count === 1 ? 'is' : 'are'} open for registration. Meet mentors in the room, demo on a stage and build with students from nearby colleges.`
        : 'No in-person hackathons are open right now. New offline events are added as colleges and companies announce them.',
    base: { modes: ['offline', 'hybrid'] },
    jsonLdName: 'In-person hackathons',
    guides: [
      { href: '/cities', label: 'Browse hackathons by city' },
      { href: '/near-me', label: 'Find events nearest to you' },
      { href: '/blog/checklist-before-you-register', label: 'Checklist before you register' },
    ],
    copy: (items) => {
      const open = openEvents(items).filter((h) => h.mode !== 'online');
      const count = open.length;
      const themes = themesOf(open);
      const cities = citiesOf(open);
      const free = open.filter((h) => h.fee === 0).length;
      const beginner = open.filter((h) => h.beginnerFriendly).length;
      const next = nextDeadline(open);
      return {
        title: 'In-person hackathons: what to expect',
        paragraphs: count
          ? [
              `${plural(count, 'in-person hackathon')} ${count === 1 ? 'is' : 'are'} open for registration right now${cities.length ? `, including events in ${join(cities)}` : ''}${themes.length ? `, across ${join(themes)}` : ''}. ${free > 0 ? `${free} ${free === 1 ? 'is' : 'are'} free to enter` : 'Check the entry fee on each listing'}, and ${beginner > 0 ? `${beginner} ${beginner === 1 ? 'is' : 'are'} marked beginner friendly` : 'the beginner filter shows which ones suit first-timers'}.`,
              next
                ? `The next deadline is ${formatDay(next.registrationDeadline)}. Offline events usually include mentoring, meals and a stage pitch, and some cover travel or stay for shortlisted teams, so read the logistics section before you apply.`
                : 'Offline events usually include mentoring, meals and a stage pitch, and some cover travel or stay for shortlisted teams, so read the logistics section before you apply.',
              `The room is the advantage: you can ask a mentor a question in person, test hardware on the spot and meet people who will be at the next event too. ${howToStart('in-person hackathons')}`,
            ]
          : [
              'There are no in-person or hybrid hackathons open in our listings right now. Colleges and companies usually announce offline events a few weeks ahead, and we check their pages twice a day.',
              'In the meantime, online hackathons are open to anyone, and the calendar shows every upcoming deadline in one view.',
              'Organizing an offline event? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'Are offline hackathons better than online ones?',
            a: 'Neither is universally better. Offline events give you mentors in the room, hardware to test and a stronger team experience, but they cost time and travel. Online events are easier to fit around exams and let you compete with a wider field. Pick the format that matches your schedule and what you want to get out of the weekend.',
          },
          {
            q: 'Do I need a team to join an in-person hackathon?',
            a: 'Many events allow solo entry, but most students form teams of two to four. If you do not have one, post on the Team Finder board with your city and skills, or join the event’s team-formation group and introduce yourself early.',
          },
          {
            q: 'What should I bring to an offline hackathon?',
            a: 'A laptop and charger, extension cords, a student ID, any hardware you plan to use, a refillable water bottle and a light jacket for the night. If the event allows pre-installed tools, set up your editor, Git and a starter repository before you arrive.',
          },
        ],
      };
    },
  },

  free: {
    path: '/free-hackathons',
    metaTitle: 'Free Hackathons {year}: No Entry Fee, Open Now',
    metaDescription:
      'Free hackathons open for registration. Compare deadlines, themes, prizes and team sizes, and enter without paying an entry fee. Free for students to search.',
    keywords: ['free hackathons', 'free hackathons {year}', 'hackathons with no entry fee', 'free online hackathons', 'free hackathons for students', 'free coding competitions'],
    heroTitle: 'Free',
    heroAccent: 'hackathons',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'hackathon')} with no entry fee ${count === 1 ? 'is' : 'are'} open for registration right now. No registration charge, no pay-to-compete.`
        : 'No free hackathons are open at this moment. Most student-run and platform events charge nothing, so check back soon.',
    base: { fee: 'free' },
    jsonLdName: 'Free hackathons',
    guides: [
      { href: '/blog/free-online-hackathons-for-beginners', label: 'Free online hackathons for beginners' },
      { href: '/hackathons-with-prizes', label: 'Hackathons with prizes' },
      { href: '/beginner-friendly-hackathons', label: 'Beginner-friendly hackathons' },
    ],
    copy: (items) => {
      const open = openEvents(items).filter((h) => h.fee === 0);
      const count = open.length;
      const themes = themesOf(open);
      const online = open.filter((h) => h.mode === 'online').length;
      const beginner = open.filter((h) => h.beginnerFriendly).length;
      const next = nextDeadline(open);
      return {
        title: 'Free hackathons: what to expect',
        paragraphs: count
          ? [
              `${plural(count, 'free hackathon')} ${count === 1 ? 'is' : 'are'} open for registration right now${themes.length ? `, across ${join(themes)}` : ''}. ${online > 0 ? `${online} can be joined online, so there is no travel cost either` : 'They are in-person events, so check the venue before you commit'}, and ${beginner > 0 ? `${beginner} ${beginner === 1 ? 'is' : 'are'} marked beginner friendly` : 'the beginner filter shows which ones suit first-timers'}.`,
              next
                ? `The next deadline is ${formatDay(next.registrationDeadline)}. “Free” usually means no entry fee; it does not always include travel, stay or hardware. Read the logistics section so a free event does not become an expensive weekend.`
                : '“Free” usually means no entry fee; it does not always include travel, stay or hardware. Read the logistics section so a free event does not become an expensive weekend.',
              `Free events are where most students start, and the competition is often just as strong. ${howToStart('free hackathons')}`,
            ]
          : [
              'There are no free hackathons open in our listings right now. College clubs, platform communities and company-run student events usually charge nothing, and we check their pages twice a day.',
              'In the meantime, the full hackathon list includes paid events with scholarships or fee waivers, and the calendar shows every upcoming deadline.',
              'Organizing a free event? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'Are free hackathons worth attending?',
            a: 'Yes. A free event removes the financial risk of trying a hackathon for the first time. Many free events are run by college clubs, developer communities or companies using them as a talent pipeline, so the mentoring and networking can be as valuable as the prize.',
          },
          {
            q: 'What is the catch with a free hackathon?',
            a: 'Usually there is none beyond the organizer’s goal: community building, recruiting or promoting a product or API. Read the rules for anything that asks you to hand over ownership of your project or commit to unpaid work after the event.',
          },
          {
            q: 'Do free hackathons still have prizes?',
            a: 'Many do. Prizes can be cash, internships, cloud credits, hardware or certificates. Filter by prize on the main listing page if that matters to you, and check whether the prize is split across tracks or awarded to a single overall winner.',
          },
        ],
      };
    },
  },

  prizes: {
    path: '/hackathons-with-prizes',
    metaTitle: 'Hackathons With Prizes {year}: Cash & Internships',
    metaDescription:
      'Hackathons with cash prizes, internships and credits, open now. Compare prize pools, deadlines, themes and team sizes, and pick an event worth your weekend.',
    keywords: ['hackathons with prizes', 'hackathons with cash prizes', 'hackathon prize money', 'high prize hackathons', 'hackathons with internships', 'hackathons with prizes {year}'],
    heroTitle: 'Hackathons with',
    heroAccent: 'prizes',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'hackathon')} with a stated prize ${count === 1 ? 'is' : 'are'} open for registration. Compare the pool, the number of winning teams and what else the organizer awards.`
        : 'No prize hackathons are open at this moment. New sponsored events are added as companies announce them.',
    base: { minPrize: 1, sort: 'prize' },
    jsonLdName: 'Hackathons with prizes',
    guides: [
      { href: '/blog/hackathons-with-prizes', label: 'What hackathon prizes actually pay' },
      { href: '/blog/how-to-win-your-first-hackathon', label: 'How to win your first hackathon' },
      { href: '/blog/pitch-your-project-in-three-minutes', label: 'Pitch in three minutes' },
    ],
    copy: (items) => {
      const open = openEvents(items).filter((h) => h.prizePool > 0 && !h.prizeOutlier);
      const count = open.length;
      const themes = themesOf(open);
      const online = open.filter((h) => h.mode === 'online').length;
      const next = nextDeadline(open);
      const total = open.reduce((sum, h) => sum + prizeInInr(h.prizePool, h.prizeCurrency), 0);
      return {
        title: 'Hackathons with prizes: what to expect',
        paragraphs: count
          ? [
              `${plural(count, 'hackathon')} with a stated prize pool ${count === 1 ? 'is' : 'are'} open for registration right now${themes.length ? `, across ${join(themes)}` : ''}. ${online > 0 ? `${online} can be joined online` : 'They are in-person events'}, and the listed pools add up to roughly ₹${total.toLocaleString('en-IN')} across the open events. Treat that as a headline, not a payday.`,
              next
                ? `The next deadline is ${formatDay(next.registrationDeadline)}. A prize pool is usually split across overall winners, sponsored tracks and special mentions, so read the breakdown and aim for a lane you can realistically win.`
                : 'A prize pool is usually split across overall winners, sponsored tracks and special mentions, so read the breakdown and aim for a lane you can realistically win.',
              `Cash is only one kind of prize. Internships, interview passes, cloud credits, hardware and incubation can be worth more to a student than a small cash split. ${howToStart('prize hackathons')}`,
            ]
          : [
              'There are no hackathons with a stated prize open in our listings right now. Company-sponsored and college-fest events usually announce prizes a few weeks ahead, and we check their pages twice a day.',
              'In the meantime, the full hackathon list includes events that award internships, credits and certificates rather than cash.',
              'Running a sponsored event? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'How much prize money do hackathons usually offer?',
            a: 'It ranges from a few thousand rupees at a campus event to several lakhs at a national company-run hackathon. Compare the total pool, the number of winning teams and any track prizes rather than the headline number alone.',
          },
          {
            q: 'Is hackathon prize money split between teammates?',
            a: 'Usually yes. Most organizers treat the team as one winner and expect the members to divide the prize themselves. Agree on an equal split before the event starts, and check whether the organizer pays the team leader or each member separately.',
          },
          {
            q: 'Do hackathons offer internships instead of cash?',
            a: 'Many company-run events do. A strong demo can lead to an interview or a paid internship, which is often worth more to a student than a small cash prize. Check the rewards section of each listing for what the sponsor is offering.',
          },
        ],
      };
    },
  },

  beginner: {
    path: '/beginner-friendly-hackathons',
    metaTitle: 'Beginner-Friendly Hackathons {year}: Start Here',
    metaDescription:
      'Beginner-friendly hackathons open now. Events that welcome first-timers, with mentors, workshops and realistic team sizes. Free to search.',
    keywords: ['beginner friendly hackathons', 'hackathons for beginners', 'first hackathon', 'easy hackathons for students', 'beginner hackathons {year}', 'hackathons for first time participants'],
    heroTitle: 'Beginner-friendly',
    heroAccent: 'hackathons',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'hackathon')} that welcome first-timers ${count === 1 ? 'is' : 'are'} open for registration. Look for mentoring, workshops and a team size you can manage.`
        : 'No beginner-friendly hackathons are open right now. Many student events mark themselves beginner friendly when registrations open.',
    base: { beginner: true },
    jsonLdName: 'Beginner-friendly hackathons',
    guides: [
      { href: '/blog/what-is-a-hackathon', label: 'What is a hackathon?' },
      { href: '/blog/how-to-win-your-first-hackathon', label: 'How to win your first hackathon' },
      { href: '/blog/find-the-right-teammates', label: 'Find the right teammates' },
    ],
    copy: (items) => {
      const open = openEvents(items).filter((h) => h.beginnerFriendly);
      const count = open.length;
      const themes = themesOf(open);
      const free = open.filter((h) => h.fee === 0).length;
      const online = open.filter((h) => h.mode === 'online').length;
      const next = nextDeadline(open);
      return {
        title: 'Beginner-friendly hackathons: what to expect',
        paragraphs: count
          ? [
              `${plural(count, 'beginner-friendly hackathon')} ${count === 1 ? 'is' : 'are'} open for registration right now${themes.length ? `, across ${join(themes)}` : ''}. ${free > 0 ? `${free} ${free === 1 ? 'is' : 'are'} free to enter` : 'Check the entry fee on each listing'}, and ${online > 0 ? `${online} can be joined online` : 'they are in-person events, which makes it easier to ask for help'}.`,
              next
                ? `The next deadline is ${formatDay(next.registrationDeadline)}. Beginner-friendly does not mean low effort: it usually means the organizers provide mentors, workshops and judging that rewards learning, not just polish.`
                : 'Beginner-friendly does not mean low effort: it usually means the organizers provide mentors, workshops and judging that rewards learning, not just polish.',
              `Your goal for a first event is to finish something small and demo it. Pick one user, one problem and one working flow, then use the rest of the time to make the demo stable. ${howToStart('your first hackathon')}`,
            ]
          : [
              'There are no beginner-friendly hackathons open in our listings right now. College clubs and platform communities often label first-timer events when registrations open, and we check their pages twice a day.',
              'In the meantime, the first-timer guide covers how to prepare, what to build and how to pitch, and the Team Finder board is a good place to find people to learn with.',
              'Organizing a first-timer-friendly event? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'What counts as a beginner-friendly hackathon?',
            a: 'An event that explicitly welcomes first-timers, usually with mentors, workshops, a beginner track or judging that values learning over polish. On HackathonFinder, the beginner-friendly tag comes from the organizer’s own description or eligibility notes.',
          },
          {
            q: 'Can I join a hackathon with no coding experience?',
            a: 'Yes, especially at beginner-friendly events. Teams need designers, researchers, writers and presenters as much as coders. Be honest about what you can do, pick a role you can own, and use the event’s workshops to learn the rest.',
          },
          {
            q: 'How many people should be on a first hackathon team?',
            a: 'Two to four is a comfortable range. A solo team is simpler to coordinate but harder to finish; a large team can split roles but needs more communication. Check the event’s team size limit before you invite people.',
          },
        ],
      };
    },
  },

  closing: {
    path: '/closing-soon',
    metaTitle: 'Hackathons Closing Soon: Deadlines This Week',
    metaDescription:
      'Hackathons closing soon. Registration deadlines in the next few days, with theme, mode, prize and team size. Apply before the window closes.',
    keywords: ['hackathons closing soon', 'hackathon deadlines this week', 'last chance hackathons', 'hackathons closing this week', 'hackathon registration deadline'],
    heroTitle: 'Closing',
    heroAccent: 'soon',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'hackathon')} ${count === 1 ? 'is' : 'are'} closing registration in the next few days. Sort by deadline, check the rules and apply before the window shuts.`
        : 'No hackathons are closing in the next few days. The full list still has events with later deadlines.',
    base: { status: 'closing-soon' },
    jsonLdName: 'Hackathons closing soon',
    guides: [
      { href: '/hackathons', label: 'All upcoming hackathons' },
      { href: '/calendar', label: 'Deadline calendar' },
      { href: '/blog/checklist-before-you-register', label: 'Checklist before you register' },
    ],
    copy: (items) => {
      const open = openEvents(items).filter((h) => h.status === 'closing-soon');
      const count = open.length;
      const themes = themesOf(open);
      const online = open.filter((h) => h.mode === 'online').length;
      const next = nextDeadline(open);
      return {
        title: 'Hackathons closing soon: how to decide fast',
        paragraphs: count
          ? [
              `${plural(count, 'hackathon')} ${count === 1 ? 'is' : 'are'} in the final days of registration${themes.length ? `, across ${join(themes)}` : ''}. ${online > 0 ? `${online} can be joined online, so you can enter without travel plans` : 'They are in-person events, so check the venue and dates before you commit'}.`,
              next
                ? `The earliest deadline is ${formatDay(next.registrationDeadline)}. Read the eligibility, team size and submission rules before you register; a rushed application to the wrong event wastes more time than it saves.`
                : 'Read the eligibility, team size and submission rules before you register; a rushed application to the wrong event wastes more time than it saves.',
              `If you are deciding between events, prefer the one whose dates you can actually keep and whose theme you can demo in a weekend. ${howToStart('a last-minute hackathon')}`,
            ]
          : [
              'No hackathons are in their final registration days right now. Deadlines move quickly, so the full list is the better place to shortlist events with later dates.',
              'The calendar shows every upcoming start date and registration deadline in one view, so you can plan around exams and college events.',
              'Know an event closing soon? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'How close to the deadline can I register for a hackathon?',
            a: 'Usually until the stated registration deadline, but some events close early when capacity fills. Do not wait for the last hour: application portals slow down near the deadline and organizers sometimes review applications in batches.',
          },
          {
            q: 'Can I still join if registration just closed?',
            a: 'Sometimes. Email the organizer and ask about a waitlist or a late entry, especially for online events. Do not assume a closed form means no; a short, polite message occasionally opens a spot.',
          },
          {
            q: 'What should I check before registering at the last minute?',
            a: 'Confirm the event dates, eligibility, team size, entry fee and what you must submit. Check whether the event clashes with exams or travel, and make sure you can attend the full build window, not just the opening ceremony.',
          },
        ],
      };
    },
  },

  new: {
    path: '/new-hackathons',
    metaTitle: 'New Hackathons: Just Added This Week',
    metaDescription:
      'The newest hackathons added to HackathonFinder. Freshly announced events, sorted by when we listed them, with deadlines, themes and prizes.',
    keywords: ['new hackathons', 'newly added hackathons', 'latest hackathons', 'recently announced hackathons', 'new hackathons {year}', 'just announced hackathons'],
    heroTitle: 'New',
    heroAccent: 'hackathons',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'newly listed hackathon')} ${count === 1 ? 'was' : 'were'} added most recently. Early listings give you more time to form a team and prepare.`
        : 'Nothing new has been listed yet. We check the major platforms twice a day, so fresh events appear here first.',
    base: { sort: 'newest' },
    jsonLdName: 'New hackathons',
    guides: [
      { href: '/hackathons', label: 'All open hackathons' },
      { href: '/closing-soon', label: 'Closing soon' },
      { href: '/teams', label: 'Find teammates early' },
    ],
    copy: (items) => {
      const open = openEvents(items).sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt));
      const count = open.length;
      const themes = themesOf(open.slice(0, 12));
      const online = open.filter((h) => h.mode === 'online').length;
      const fresh = open.filter((h) => Date.now() - Date.parse(h.addedAt) < 7 * 86_400_000).length;
      return {
        title: 'New hackathons: why early registration matters',
        paragraphs: count
          ? [
              `${plural(count, 'hackathon')} ${count === 1 ? 'is' : 'are'} open for registration, and ${fresh > 0 ? `${fresh} ${fresh === 1 ? 'was' : 'were'} added in the last seven days` : 'the newest listings are at the top of this page'}${themes.length ? `, across ${join(themes)}` : ''}. ${online > 0 ? `${online} can be joined online` : 'They are in-person events'}.`,
              'New listings are the ones with the most runway. You have time to read the rules, form a team, learn the sponsor’s tools and prepare a demo instead of scrambling in the final week.',
              `Apply early even when the event itself is weeks away: many organizers review applications in batches and close early when capacity fills. ${howToStart('a newly announced hackathon')}`,
            ]
          : [
              'Nothing new has been listed yet. We check Devpost, Devfolio, Unstop, MLH and organizer pages twice a day, so fresh events appear here first.',
              'In the meantime, the full hackathon list includes every open event, and the calendar shows upcoming deadlines in one view.',
              'Know about an event we have missed? You can add it for free and it will be reviewed before it goes live.',
            ],
        faqs: [
          {
            q: 'How often are new hackathons added?',
            a: 'Listings are checked twice a day and new events usually appear within a day of being announced on the major platforms or an organizer’s page. The newest additions are sorted to the top of this page.',
          },
          {
            q: 'Is it better to register early?',
            a: 'Yes. Early registration gives you more time to form a team, read the rules and prepare, and some events close applications early when capacity fills. Early applicants also get first pick of travel support or limited slots.',
          },
          {
            q: 'Can I list a hackathon that is not on HackathonFinder?',
            a: 'Yes. Use the submit page to add an event. It is free, and every submission is reviewed before it goes live so the listings stay accurate.',
          },
        ],
      };
    },
  },
  tech: {
    path: '/events',
    metaTitle: 'Tech Events in India {year}: DevFests, Meetups, Workshops',
    metaDescription:
      'Upcoming coding and tech events in India: DevFests, GDG and AI meetups, coding workshops, study jams and developer conferences, with dates, venues and the official RSVP link.',
    keywords: ['coding events in india', 'tech events in india', 'devfest {year}', 'gdg events', 'developer meetups', 'tech meetups near me', 'tech conferences india', 'ai meetups', 'coding workshops'],
    heroTitle: 'Coding & tech',
    heroAccent: 'events',
    heroIntro: (count) =>
      count > 0
        ? `${plural(count, 'tech event')} coming up: DevFests, GDG and AI meetups, developer conferences and coding workshops. Not hackathons, but the rooms where you meet the people you will build with next.`
        : 'No tech events are listed right now. We look for DevFests, GDG and AI meetups and developer conferences in Indian cities every day, so new ones appear soon after they are announced.',
    base: { types: ['tech-event'] },
    jsonLdName: 'Coding and tech events in India',
    guides: [
      { href: '/hackathons', label: 'Upcoming hackathons' },
      { href: '/teams', label: 'Find teammates on Team Finder' },
      { href: '/calendar', label: 'Hackathon calendar' },
    ],
    copy: (items) => {
      const open = openEvents(items);
      const count = open.length;
      const cities = citiesOf(open, 4);
      const free = open.filter((h) => h.fee === 0).length;
      const next = [...open].sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))[0];
      // Students search DevFests by city ("devfest gurugram", "google devfest surat"): name them.
      const devfests = open
        .filter((h) => /dev\s?fest/i.test(h.title))
        .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))
        .slice(0, 8);
      const devfestLine = devfests.length
        ? `Upcoming Google DevFests: ${join(devfests.map((h) => `${h.title} on ${formatDay(h.startDate)}${h.mode === 'online' ? ' (online)' : h.city ? ` in ${cityName(h.city, h.cityName)}` : ''}`))}. DevFests are community-run Google developer festivals, usually free, organised by local GDG chapters, with talks, workshops and often a hackathon.`
        : '';
      // GDG chapter events other than DevFests ("gdg hyderabad events", "gdg chennai upcoming events").
      const gdg = open
        .filter((h) => /\bgdg\b|google developer group/i.test(h.title) && !/dev\s?fest/i.test(h.title))
        .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate))
        .slice(0, 8);
      const gdgLine = gdg.length
        ? `GDG events coming up: ${join(gdg.map((h) => `${h.title} on ${formatDay(h.startDate)}${h.mode === 'online' ? ' (online)' : h.city ? ` in ${cityName(h.city, h.cityName)}` : ''}`))}. Google Developer Groups are free local communities that run study jams, talks and build sessions all year, not only during DevFest season.`
        : '';
      return {
        title: 'Tech events: DevFests, meetups and conferences',
        paragraphs: count
          ? [
              `${plural(count, 'tech event')} ${count === 1 ? 'is' : 'are'} coming up${cities.length ? `, in ${join(cities)}` : ''}. ${free > 0 ? `${free} ${free === 1 ? 'is' : 'are'} free to attend` : 'Each listing states whether there is a fee'}, and every listing links to the organizer's own RSVP page.`,
              next
                ? `The next one starts on ${formatDay(next.startDate)}. Community events like DevFests and GDG meetups fill up fast, so RSVP as soon as you know you can go: seats are usually confirmed in the order people register.`
                : 'Community events like DevFests and GDG meetups fill up fast, so RSVP as soon as you know you can go: seats are usually confirmed in the order people register.',
              ...(devfestLine ? [devfestLine] : []),
              ...(gdgLine ? [gdgLine] : []),
              'Go with a question, not a pitch. Talks show what teams are building, and the hallway is where hackathon teams form: bring a project idea and leave with two people who want to build it with you.',
            ]
          : [
              'There are no tech events in our listings right now. We look for DevFests, GDG and AI meetups, developer conferences and coding workshops in Indian cities every day.',
              'In the meantime, the hackathon list and the calendar show every upcoming event you can build at.',
            ],
        faqs: [
          {
            q: 'What counts as a tech event here?',
            a: 'Coding and developer events that are not hackathons: Google DevFests and other GDG events, AI and developer meetups, tech conferences, study jams and coding workshops. Hackathons, ideathons and coding contests have their own pages.',
          },
          {
            q: 'Are these events free?',
            a:
              free > 0
                ? `Most community events are. ${free} of the ${count} upcoming events are free to attend; each listing states the cost before you RSVP.`
                : 'Most community events are free, and conferences may charge for a ticket. Each listing states the cost before you RSVP.',
          },
          {
            q: 'Do you list online webinars?',
            a: 'Only online events run by communities in India. We list in-person events in Indian cities first, because that is where meeting people pays off most.',
          },
        ],
      };
    },
  },
};
