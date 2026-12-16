import type { Metadata } from 'next';
import { faqJsonLd, JsonLd, keywordsWithYear, pageMetadata, withYear } from '@/lib/seo';
import CalendarView from '@/components/calendar/CalendarView';
import SeoContent from '@/components/seo/SeoContent';
import { PageHero } from '@/components/ui';
import { calendarCopy } from '@/lib/listingCopy';
import { getHackathons } from '@/server/hackathons';

export const dynamic = 'force-dynamic';

// Per request, so the year rolls over without a deploy ("2026–27" from October).
export function generateMetadata(): Metadata {
  return pageMetadata({
    title: withYear('Hackathon Calendar {year}: Upcoming Dates & Deadlines'),
    description: 'Every upcoming hackathon start date and registration deadline, online and across India, in one calendar. Never miss a deadline again.',
    path: '/calendar',
    keywords: keywordsWithYear(['hackathon calendar', 'hackathon calendar {year}', 'upcoming hackathons {year}', 'hackathon {year}', 'hackathon deadlines', 'hackathon dates']),
  });
}

export default async function CalendarPage() {
  const { items, nowIso } = await getHackathons();
  const copy = calendarCopy(items, new Date(nowIso));
  return (
    <>
      <JsonLd data={faqJsonLd(copy.faqs)} />
      <PageHero title="Plan your"
        accent="hackathon month"
        description="Every start date and registration deadline in one place. Click an event to see details and register."
      />
      <section className="bg-surface py-10">
        <div className="container-page">
          <CalendarView items={items} nowIso={nowIso} />
          <SeoContent
            copy={copy}
            links={[
              { href: '/closing-soon', label: 'Hackathons closing soon' },
              { href: '/new-hackathons', label: 'Newly added hackathons' },
              { href: '/near-me', label: 'Hackathons near me' },
            ]}
          />
        </div>
      </section>
    </>
  );
}
