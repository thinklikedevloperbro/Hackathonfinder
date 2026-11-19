import type { Metadata } from 'next';
import IntentPageView, { intentMetadata } from '@/components/seo/IntentPage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = intentMetadata('free');

export default async function FreeHackathonsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <IntentPageView slug="free" searchParams={await props.searchParams} />;
}
