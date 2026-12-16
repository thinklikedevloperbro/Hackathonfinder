import type { Metadata } from 'next';
import Explorer from '@/components/hackathon/Explorer';
import SeoContent from '@/components/seo/SeoContent';
import { PageHero } from '@/components/ui';
import { DEFAULT_FILTERS, applyFilters, parseFilters } from '@/lib/filters';
import { INTENT_PAGES, type IntentSlug } from '@/lib/intentPages';
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, JsonLd, keywordsWithYear, pageMetadata, withYear } from '@/lib/seo';
import { getHackathons } from '@/server/hackathons';

type SearchParams = Record<string, string | string[] | undefined>;

/** Metadata for one intent landing page; each route file exports the result. */
export function intentMetadata(slug: IntentSlug): Metadata {
  const cfg = INTENT_PAGES[slug];
  return pageMetadata({
    title: withYear(cfg.metaTitle),
    description: withYear(cfg.metaDescription),
    path: cfg.path,
    keywords: keywordsWithYear(cfg.keywords),
  });
}

/**
 * A listing page with a fixed filter plus server-rendered copy, FAQ and structured
 * data. The Explorer still lets the visitor narrow the results, but the page's own
 * filter is part of the page, not the URL.
 */
export default async function IntentPageView({ slug, searchParams }: { slug: IntentSlug; searchParams: SearchParams }) {
  const cfg = INTENT_PAGES[slug];
  const base = { ...DEFAULT_FILTERS, ...cfg.base };
  // The Tech events page reads tech events; every other intent page reads hackathons only.
  const { items } = await getHackathons(undefined, base.types.includes('tech-event') ? 'tech' : 'hackathons');
  const list = applyFilters(items, base);
  const copy = cfg.copy(items);
  const name = cfg.heroAccent ? `${cfg.heroTitle} ${cfg.heroAccent}` : cfg.heroTitle;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            ...(base.types.includes('tech-event') ? [] : [{ name: 'Hackathons', path: '/hackathons' }]),
            { name, path: cfg.path },
          ]),
          itemListJsonLd(cfg.jsonLdName, list),
          faqJsonLd(copy.faqs),
        ]}
      />
      <PageHero title={cfg.heroTitle} accent={cfg.heroAccent} description={cfg.heroIntro(list.length)} />
      <section className="bg-surface py-10">
        <div className="container-page">
          <Explorer items={items} initial={parseFilters(searchParams, base)} base={base} />
          <SeoContent copy={copy} links={cfg.guides} />
        </div>
      </section>
    </>
  );
}
