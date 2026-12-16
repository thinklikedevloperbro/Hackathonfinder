import type { Metadata } from 'next';
import { keywordsWithYear, pageMetadata, withYear } from '@/lib/seo';
import Explorer from '@/components/hackathon/Explorer';
import { PageHero } from '@/components/ui';
import { isTechEvent } from '@hackathonfinder/shared';
import { openOnly } from '@/lib/hackathons';
import { getHackathons } from '@/server/hackathons';
import { parseFilters } from '@/lib/filters';

export const dynamic = 'force-dynamic';

// Per request, so the year rolls over without a deploy ("2026–27" from October).
export function generateMetadata(): Metadata {
  return pageMetadata({
    title: withYear('Upcoming Hackathons {year}: Online & In Person'),
    description: 'Every open hackathon in one place: search by city, online or offline, deadline, team size, prize, fee, theme and eligibility. Updated twice a day.',
    path: '/hackathons',
    keywords: keywordsWithYear(['upcoming hackathons', 'hackathons near me', 'hackathons {year}', 'online hackathons', 'offline hackathons', 'hackathons for students', 'coding competitions']),
  });
}

export default async function HackathonsPage(
  props: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
  }
) {
  const searchParams = await props.searchParams;
  // Everything, so the Type filter can show tech events; with no type picked the explorer shows hackathons only.
  const { items } = await getHackathons(undefined, 'all');
  const initial = parseFilters(searchParams);

  return (
    <>
      <PageHero title="Explore hackathons"
        description={`${openOnly(items.filter((h) => !isTechEvent(h.type))).length} events are open for registration right now. Filter by what matters to you and register on the official page.`}
      />
      <section className="bg-surface py-8">
        <div className="container-page">
          <Explorer items={items} initial={initial} />
        </div>
      </section>
    </>
  );
}
