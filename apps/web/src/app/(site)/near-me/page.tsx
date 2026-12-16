import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { CITIES } from '@hackathonfinder/shared';
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, JsonLd, pageMetadata } from '@/lib/seo';
import Explorer from '@/components/hackathon/Explorer';
import SeoContent from '@/components/seo/SeoContent';
import { NEAR_ME_FILTERS, parseFilters } from '@/lib/filters';
import { inPersonByCity, nearMeCopy } from '@/lib/listingCopy';
import { getHackathons } from '@/server/hackathons';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMetadata({
  title: 'Hackathons Near Me: Find Offline Hackathons Nearby',
  description: 'Find the hackathons closest to you. Share your location or pick your city to see in-person events nearest first, plus online events you can join from anywhere.',
  path: '/near-me',
  keywords: [
    'hackathons near me',
    'hackathon near me',
    'offline hackathons near me',
    'offline hackathon near me',
    'hackathons near me for college students',
    'how to find hackathons near me',
    'local hackathons',
    'hackathons in my city',
    'coding events near me',
  ],
});

/**
 * Listings first (nearest in-person events, then online), so a tap on "Near me" shows events
 * at once. The heading, city links and FAQ give search engines and first-time visitors the
 * context the bare list lacked.
 */
export default async function NearMePage(
  props: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
  }
) {
  const searchParams = await props.searchParams;
  const { items } = await getHackathons();
  const copy = nearMeCopy(items);
  const byCity = new Map(inPersonByCity(items).map((c) => [c.slug, c.count]));
  // Busiest cities first, then the rest of the catalog, so every city page gets a link.
  const cities = [...CITIES].sort((a, b) => (byCity.get(b.slug) ?? 0) - (byCity.get(a.slug) ?? 0) || a.name.localeCompare(b.name));
  const inPerson = items
    .filter((h) => h.mode !== 'online' && (h.status === 'open' || h.status === 'closing-soon'))
    .sort((a, b) => Date.parse(a.registrationDeadline) - Date.parse(b.registrationDeadline));
  const total = inPerson.length;

  return (
    <>
      <JsonLd data={[breadcrumbJsonLd([{ name: 'Hackathons near me', path: '/near-me' }]), itemListJsonLd('In-person hackathons near you', inPerson), faqJsonLd(copy.faqs)]} />
      <section className="bg-surface py-8">
        <div className="container-page">
          <header className="mb-6">
            <h1 className="font-sans text-2xl font-bold normal-case tracking-normal sm:text-3xl">Hackathons near me</h1>
            <p className="mt-1 max-w-3xl text-sm text-ink/70">
              {total > 0
                ? `${total} in-person ${total === 1 ? 'hackathon is' : 'hackathons are'} open now. Allow location to see the nearest first, or pick your city below.`
                : 'Allow location to see in-person hackathons nearest first, or pick your city below. Online events you can join from anywhere follow.'}
            </p>
          </header>
          <Explorer items={items} initial={parseFilters(searchParams, NEAR_ME_FILTERS)} base={NEAR_ME_FILTERS} autoLocate />

          <section className="mt-12 border-t border-ink/10 pt-10" aria-labelledby="near-me-cities">
            <h2 id="near-me-cities" className="text-2xl font-bold sm:text-3xl">
              Hackathons by city
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {cities.map((c) => {
                const n = byCity.get(c.slug) ?? 0;
                return (
                  <li key={c.slug}>
                    <Link href={`/cities/${c.slug}`} className="hit-pad card flex items-center gap-2 p-3 text-sm font-semibold transition hover:-translate-y-0.5 hover:shadow-lift">
                      <MapPin className="h-4 w-4 shrink-0 text-ink/50" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">Hackathons in {c.name}</span>
                      {n > 0 && <span className="shrink-0 text-xs font-medium text-ink/60">{n}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <SeoContent
            copy={copy}
            links={[
              { href: '/online-hackathons', label: 'Online hackathons, from anywhere' },
              { href: '/blog/hackathons-near-me', label: 'Guide: finding hackathons near you' },
              { href: '/in-person-hackathons', label: 'All in-person hackathons' },
            ]}
          />
        </div>
      </section>
    </>
  );
}
