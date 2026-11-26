import type { Metadata } from 'next';
import { Settings } from 'lucide-react';
import SignInPrompt from '@/components/auth/SignInPrompt';
import SettingsView from '@/components/profile/SettingsView';
import { getSessionUser } from '@/server/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Your HackathonFinder account: password, sign-in methods and email preferences.',
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  const user = await getSessionUser();
  return (
    <section className="bg-surface py-8 sm:py-12">
      <div className="container-page max-w-3xl">
        {user ? (
          <SettingsView />
        ) : (
          <SignInPrompt
            next="/settings"
            icon={Settings}
            title="Account settings"
            text="Sign in to change your password, confirm your email and choose which emails you get."
          />
        )}
      </div>
    </section>
  );
}
