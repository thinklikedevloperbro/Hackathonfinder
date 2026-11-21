import type { Metadata } from 'next';
import IntentPageView, { intentMetadata } from '@/components/seo/IntentPage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = intentMetadata('tech');

export default async function EventsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <IntentPageView slug="tech" searchParams={await props.searchParams} />;
}
