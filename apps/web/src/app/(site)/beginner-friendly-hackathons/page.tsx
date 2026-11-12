import type { Metadata } from 'next';
import IntentPageView, { intentMetadata } from '@/components/seo/IntentPage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = intentMetadata('beginner');

export default async function BeginnerFriendlyHackathonsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <IntentPageView slug="beginner" searchParams={await props.searchParams} />;
}
