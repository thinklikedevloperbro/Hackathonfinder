import type { Metadata } from 'next';
import IntentPageView, { intentMetadata } from '@/components/seo/IntentPage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = intentMetadata('in-person');

export default async function InPersonHackathonsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <IntentPageView slug="in-person" searchParams={await props.searchParams} />;
}
