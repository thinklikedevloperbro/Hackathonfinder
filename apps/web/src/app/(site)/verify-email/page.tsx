import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import AuthShell from '@/components/auth/AuthShell';
import VerifyOtpForm from '@/components/auth/VerifyOtpForm';
import { safeNext } from '@/components/auth/authUtils';
import { getSessionUser } from '@/server/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Verify your email',
  description: 'Enter the 4-digit code emailed to you to confirm your HackathonFinder account.',
  robots: { index: false, follow: false },
};

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function VerifyEmailPage(props: { searchParams: Promise<Search> }) {
  const searchParams = await props.searchParams;
  const next = safeNext(searchParams.next);
  if (await getSessionUser()) redirect(next ?? '/profile');
  const email = one(searchParams.email).slice(0, 200);

  return (
    <AuthShell
      title="One more step"
      accent="back"
      description="A quick confirmation keeps accounts safe and your emails yours."
      perks={[
        { icon: MailCheck, text: 'A 4-digit code sent to your inbox' },
        { icon: MailCheck, text: 'Works for 10 minutes, then you can get a new one' },
        { icon: MailCheck, text: 'No credit card, no social account needed' },
      ]}
    >
      <VerifyOtpForm email={email} next={next} />
    </AuthShell>
  );
}
