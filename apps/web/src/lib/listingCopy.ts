import { CITIES, themeName, type City, type Theme } from '@hackathonfinder/shared';
import type { HackathonView } from '@/lib/hackathons';
import { formatDay } from '@/lib/format';
import { cityAliasPhrase } from '@/lib/cityAliases';
import { THEME_SEO } from '@/lib/themeSeo';

const openEvents = (items: HackathonView[]) => items.filter((h) => h.status !== 'completed');

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "a, b and c" with an Oxford-free join that reads naturally in a sentence. */
function list(values: string[]): string {
  if (values.length === 0) return '';
  if (values.length === 1) return values[0];
  return `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`;
}

export interface ListingCopy {
  title: string;
  paragraphs: string[];
  faqs: { q: string; a: string }[];
}

/**
 * Data-backed copy for a city page. Every sentence is derived from the current
 * listings, so the page says something concrete and changes when the data does
 * instead of repeating the same template across fifteen cities.
 */
export function cityCopy(city: City, items: HackathonView[]): ListingCopy {
  const open = openEvents(items).filter((h) => h.city === city.slug);
  const count = open.length;
  const themes = [...new Set(open.flatMap((h) => h.themes))].slice(0, 3).map(themeName);
  const free = open.filter((h) => h.fee === 0).length;
  const beginner = open.filter((h) => h.beginnerFriendly).length;
  const online = open.filter((h) => h.mode !== 'offline').length;
  const byDeadline = [...open].sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline));
  const next = byDeadline[0];
  const upcoming = byDeadline.filter((h) => h.status === 'open' || h.status === 'closing-soon').slice(0, 3);
  const aliases = cityAliasPhrase(city.slug);
  // "Bengaluru (Bangalore)", "Delhi NCR (New Delhi, Gurugram (Gurgaon) and Noida)": the names people search.
  const where = aliases ? `${city.name} (${aliases})` : city.name;

  const paragraphs = count
    ? [
        `${plural(count, 'hackathon, ideathon or coding competition')} in ${where} ${count === 1 ? 'is' : 'are'} open for registration right now${themes.length ? `, across ${list(themes)}` : ''}. ${free > 0 ? `${free} of them ${free === 1 ? 'is' : 'are'} free to enter` : 'Check each listing for the entry fee'}, and ${beginner > 0 ? `${beginner} ${beginner === 1 ? 'is' : 'are'} marked beginner friendly` : 'the beginner filter shows which ones suit first-timers'}.`,
        next
          ? `The next deadline is ${formatDay(next.registrationDeadline)}. ${city.name} organizers usually close registrations before the event, so shortlist two or three events instead of one and keep an eye on the calendar.`
          : `Deadlines in ${city.name} move quickly, so shortlist two or three events instead of one and keep an eye on the calendar.`,
        `Most ${city.name} events are in person, which makes them a good place to meet students from nearby colleges. ${online > 0 ? `${online} of the open listings can also be joined online.` : `If the dates do not work, online hackathons are open to anyone in ${city.state}.`} New to this? Start with the first-timer guide, then find teammates from ${city.name}.`,
      ]
    : [
        `There are no open hackathons in ${where} in our listings right now. We check event pages and platforms twice a day, so a new ${city.name} event usually appears within a day of being announced.`,
        `In the meantime, online hackathons are open to students in ${city.state}, and the calendar shows every upcoming start date and registration deadline in one view.`,
        `Organising something in ${city.name}? You can add it for free and it will be reviewed before it goes live.`,
      ];

  return {
    title: `Hackathons in ${city.name}: the details`,
    paragraphs,
    faqs: [
      {
        q: `What are the upcoming hackathons in ${city.name}?`,
        a: upcoming.length
          ? `The next ${upcoming.length === 1 ? 'one' : upcoming.length} to close ${upcoming.length === 1 ? 'is' : 'are'} ${list(upcoming.map((h) => `${h.title} (register by ${formatDay(h.registrationDeadline)})`))}. The list on this page is updated twice a day and shows every open event in ${where}, with the deadline, team size, fee and prize for each.`
          : `No ${city.name} events are open for registration right now. New ones are added within a day of being announced; follow ${city.name} on this page to see them first, or browse online hackathons in the meantime.`,
      },
      {
        q: `Are there free hackathons in ${city.name}?`,
        a:
          count === 0
            ? `There are no open ${city.name} events listed right now. When events open, the fee filter on the page shows which ones are free, and most student-run hackathons charge nothing to enter.`
            : `${free === 0 ? 'None of the currently open events' : `${free} of the ${count} open ${count === 1 ? 'event' : 'events'}`} in ${city.name} ${free === 1 ? 'is' : 'are'} free to enter. The fee filter on this page shows free events first, and each listing states the entry fee before you register.`,
      },
      {
        q: `Can I join an online hackathon from ${city.name}?`,
        a: `Yes. Online hackathons have no location requirement, so students in ${city.name} and anywhere else in ${city.state} can enter. They are a good fallback when an in-person event clashes with exams or is too far to travel.`,
      },
      {
        q: `How do I find teammates for a hackathon in ${city.name}?`,
        a: `Post on the Team Finder board with your skills, the event you have in mind and your city, then message people whose stack complements yours. College coding clubs and department groups in ${city.name} are the other reliable route, especially for in-person events.`,
      },
    ],
  };
}

/** The same idea for a theme page: what is open, what it costs and how to start. */
export function themeCopy(theme: Theme, items: HackathonView[]): ListingCopy {
  const open = openEvents(items).filter((h) => h.themes.includes(theme.slug));
  const count = open.length;
  const online = open.filter((h) => h.mode !== 'offline').length;
  const free = open.filter((h) => h.fee === 0).length;
  const beginner = open.filter((h) => h.beginnerFriendly).length;
  const cities = [...new Set(open.filter((h) => h.mode !== 'online' && h.city).map((h) => h.cityName ?? h.city))].slice(0, 3) as string[];
  const next = [...open].sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline))[0];

  const paragraphs = count
    ? [
        `${plural(count, `${theme.name} hackathon`)} ${count === 1 ? 'is' : 'are'} open for registration right now. ${online > 0 ? `${online} can be joined online` : 'They are in-person events'}, ${free > 0 ? `${free} ${free === 1 ? 'is' : 'are'} free to enter` : 'check each listing for the fee'}${beginner > 0 ? `, and ${beginner} ${beginner === 1 ? 'is' : 'are'} marked beginner friendly` : ''}.`,
        next
          ? `The next deadline is ${formatDay(next.registrationDeadline)}. ${cities.length ? `Open events are running in ${list(cities)}.` : ''} Registration usually closes before the build starts, so apply early even if the event itself is weeks away.`
          : `Registration usually closes before the build starts, so apply early even if the event itself is weeks away.`,
        `${theme.description} A narrow, working demo that solves one problem clearly scores better than a broad prototype, so pick a single user and a single workflow. Our project ideas guide has shapes that fit this track, and the pitch guide covers how to present the trade-offs.`,
      ]
    : [
        `There are no open ${theme.name} hackathons in our listings right now. We check platforms and event pages twice a day, so new ${theme.name} events usually appear within a day of being announced.`,
        `In the meantime, the full hackathon list includes events where you can choose your own theme, and the calendar shows every upcoming deadline.`,
        `If you are building for ${theme.name} anyway, the project ideas guide has directions that judges tend to reward.`,
      ];

  return {
    title: `${theme.name} hackathons: what to expect`,
    paragraphs,
    faqs: [
      {
        q: `Are ${theme.name} hackathons beginner friendly?`,
        a:
          beginner > 0
            ? `Yes. ${beginner} of the ${count} open ${theme.name} events are marked beginner friendly on HackathonFinder, which means the organizer welcomes first-timers. Look for the beginner filter on this page, and read the first-timer guide before you register.`
            : `Some ${theme.name} events welcome first-timers even when they are not marked. Check the eligibility section of each listing and ask the organizer; most student-run events care more about a clear idea than about prior experience.`,
      },
      {
        q: `Can I join a ${theme.name} hackathon online?`,
        a:
          online > 0
            ? `Yes. ${online} of the ${count} open ${theme.name} events can be joined online, so you do not need to travel. Online events usually ask for a recorded demo and a repository instead of a stage pitch.`
            : `The currently open ${theme.name} events are in person. Online hackathons with an open theme are a good alternative if you cannot travel.`,
      },
      {
        q: `What should I build for a ${theme.name} hackathon?`,
        a: `${theme.description} Pick one user with a specific problem, build the shortest working flow that solves it, and prepare a demo that shows the before and after. The project ideas guide has several shapes that fit this space.`,
      },
      ...(THEME_SEO[theme.slug] ? [THEME_SEO[theme.slug].faq] : []),
    ],
  };
}

/** Open in-person events per catalog city, most first: the "near me" page's city links and copy. */
export function inPersonByCity(items: HackathonView[]): { slug: string; name: string; count: number }[] {
  const counts = new Map<string, { slug: string; name: string; count: number }>();
  for (const h of openEvents(items)) {
    if (h.mode === 'online' || !h.city) continue;
    const city = CITIES.find((c) => c.slug === h.city);
    if (!city) continue;
    const entry = counts.get(city.slug) ?? { slug: city.slug, name: city.name, count: 0 };
    entry.count += 1;
    counts.set(city.slug, entry);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Copy and FAQ for /near-me, from the current listings. */
export function nearMeCopy(items: HackathonView[]): ListingCopy {
  const open = openEvents(items);
  const inPerson = open.filter((h) => h.mode !== 'online');
  const online = open.length - inPerson.length;
  const top = inPersonByCity(items).slice(0, 3);
  const cityCount = new Set(inPerson.map((h) => h.city).filter(Boolean)).size;

  return {
    title: 'How to find hackathons near you',
    paragraphs: [
      inPerson.length
        ? `${plural(inPerson.length, 'in-person hackathon')} ${inPerson.length === 1 ? 'is' : 'are'} open across ${plural(cityCount, 'city', 'cities')} right now${top.length ? `, most of them in ${list(top.map((c) => `${c.name} (${c.count})`))}` : ''}. ${online > 0 ? `Another ${plural(online, 'online event')} can be joined from anywhere.` : ''}`.trim()
        : `No in-person hackathons are open in our listings right now. New events are added within a day of being announced, and online hackathons can be joined from anywhere in the meantime.`,
      'Allow location access and the list above sorts in-person events by distance, nearest first, with online events after them. Your position is rounded to about a kilometre and kept only in your browser; it is never sent to our servers. You can also pick a city instead of sharing your location.',
      'Offline hackathons near you are the best way to meet students from nearby colleges, mentors and recruiters. Most are run by college tech clubs, Google Developer Groups and companies, and many accept students from any college. Check eligibility, team size and the registration deadline on each listing before you apply.',
    ],
    faqs: [
      {
        q: 'How do I find hackathons near me?',
        a: 'Open this page and allow location access: in-person hackathons are sorted by distance from you, nearest first. If you would rather not share your location, choose your city from the list, or open your city’s page to see every open event there along with its deadline, fee and prize.',
      },
      {
        q: 'Are there offline hackathons near me for college students?',
        a: inPerson.length
          ? `Yes. ${plural(inPerson.length, 'in-person event')} ${inPerson.length === 1 ? 'is' : 'are'} open right now, and most are organised by or for college students. Many accept students from any college, not only the host campus, so check the eligibility section of each listing.`
          : 'Most offline hackathons are organised by or for college students, and many accept students from any college. None are open in our listings at this moment; follow your city to see new ones first.',
      },
      {
        q: 'What if there is no hackathon in my city?',
        a: 'Look at the nearest large city: 24- and 36-hour events often provide food and a place to rest, and some reimburse travel for shortlisted teams. Online hackathons have no location requirement at all, so they are the easiest way to start while you wait for an event close by.',
      },
      {
        q: 'Do I need to share my location?',
        a: 'No. Location only sorts the list by distance. You can pick a city instead, and if you do share it, it is rounded to about a kilometre and stays in your browser.',
      },
    ],
  };
}

/** Copy and FAQ for /calendar: what starts this month and next, and the next deadlines. India time. */
export function calendarCopy(items: HackathonView[], now: Date = new Date()): ListingCopy {
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000);
  const today = ist(now);
  const monthKey = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
  const thisMonth = monthKey(today);
  const monthName = (offset: number) =>
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1)).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const startsIn = (offset: number) => items.filter((h) => h.status !== 'completed' && monthKey(ist(new Date(h.startDate))) === thisMonth + offset).length;
  const deadlines = items
    .filter((h) => h.status === 'open' || h.status === 'closing-soon')
    .sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline))
    .slice(0, 3);
  const now0 = startsIn(0);
  const next0 = startsIn(1);

  return {
    title: 'Upcoming hackathon dates and deadlines',
    paragraphs: [
      `${plural(now0, 'hackathon or event')} ${now0 === 1 ? 'starts' : 'start'} in ${monthName(0)} and ${plural(next0, 'more')} in ${monthName(1)}, online and in person across India. The calendar above shows each start date and registration deadline; open a day to see its events.`,
      deadlines.length
        ? `The next registration deadlines are ${list(deadlines.map((h) => `${h.title} (${formatDay(h.registrationDeadline)})`))}. Registration usually closes days or weeks before the event starts, so plan around the deadline, not the event date.`
        : 'No registration deadlines are coming up in our listings right now. New events are added within a day of being announced.',
      'Add any event to Google Calendar from its page, or save it to get a reminder before the deadline. Listings are checked twice a day, so dates that change are updated here.',
    ],
    faqs: [
      {
        q: 'When do most hackathons happen in India?',
        a: 'All year, with two busy seasons: August to November, when college fests and national hackathons run, and January to March, when many colleges hold their tech fests. Company-run and online hackathons are spread across the year, and December has many DevFests and winter hackathons.',
      },
      {
        q: 'How far in advance should I register for a hackathon?',
        a: 'Two to four weeks ahead is typical. Popular events close registration early or shortlist teams from the applications, so apply as soon as you have a team, and keep the registration deadline, not the event date, in your calendar.',
      },
      {
        q: 'Can I add hackathon deadlines to Google Calendar?',
        a: 'Yes. Every event page has an "Add to Google Calendar" button, and saved events send you a reminder before the registration deadline.',
      },
    ],
  };
}
