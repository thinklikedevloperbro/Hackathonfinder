import type { Metadata } from 'next';
import IntentPageView, { intentMetadata } from '@/components/seo/IntentPage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = intentMetadata('new');

export default async function NewHackathonsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <IntentPageView slug="new" searchParams={await props.searchParams} />;
}
