import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import MySubmissions from '@/components/submit/MySubmissions';
import SubmitChooser from '@/components/submit/SubmitChooser';
import { PageHero } from '@/components/ui';

export const metadata: Metadata = pageMetadata({
  title: 'Submit a Hackathon',
  description: 'Add a hackathon to HackathonFinder for free. Spotted one on Instagram, WhatsApp, Facebook or LinkedIn? Paste the link. Organizers can add full details.',
  path: '/submit',
});

const POINTS = [
  'Free for every organizer and student',
  'Spotted on Instagram, WhatsApp, Facebook or LinkedIn? Just paste the link or poster',
  'Reviewed by our team before it goes live, and we tell you when it is',
  'Students register on the official page',
];

export default async function SubmitPage(props: { searchParams: Promise<{ as?: string }> }) {
  const searchParams = await props.searchParams;
  return (
    <>
      <PageHero title="Add a hackathon"
        accent="in 30 seconds"
        description="Spotted one we don’t have, or running one yourself? Share it and help students near you find it."
      />
      <section className="bg-surface py-12">
        <div className="container-page grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <SubmitChooser initial={searchParams.as === 'organizer' ? 'organizer' : 'student'} />
          </div>
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
            <MySubmissions />
            <div className="card p-6">
              <h2 className="text-lg font-bold">Good to know</h2>
              <ul className="mt-4 space-y-3">
                {POINTS.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm text-ink/80">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg bg-ink/5 p-6">
              <h2 className="text-lg font-bold">Want more reach?</h2>
              <p className="mt-2 text-sm text-ink/70">Featured listings get top placement and a spot in our weekly digest.</p>
              <Link href="/organizers" className="mt-4 inline-block text-sm font-semibold text-ink">
                See organizer plans →
              </Link>
            </div>
          </aside>
        </div>

        <div className="container-page mt-12 grid gap-10 border-t border-line pt-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">After you hit submit</p>
            <h2 className="mt-2 text-[28px]">What happens next</h2>
            <ol className="mt-5 space-y-4">
              {[
                {
                  title: 'We check the link',
                  body: 'A live page with dates and a registration route gets added. Dead links and poster-only posts are skipped.',
                },
                {
                  title: 'We fill in the details',
                  body: 'Dates, city, mode, fee, team size and prize are normalised so the event lands in the right city, theme and deadline filters.',
                },
                {
                  title: 'It goes live',
                  body: 'You can track the status from this page, and we tell you when the listing is published.',
                },
                {
                  title: 'Organizers can claim it',
                  body: 'Claimed listings can be verified and updated when the schedule or prize changes.',
                },
              ].map((step) => (
                <li key={step.title} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                  <div>
                    <p className="font-semibold text-ink">{step.title}</p>
                    <p className="mt-1 text-sm leading-6 text-ink/70">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <p className="eyebrow">Before you submit</p>
            <h2 className="mt-2 text-[28px]">What makes a good listing</h2>
            <ul className="mt-5 space-y-3">
              {[
                'The official registration page or organizer post, not a screenshot alone.',
                'A clear start date and registration deadline, or a page that states them.',
                'The city and venue for in-person events, or “online” for remote ones.',
                'The prize, entry fee and team size if the organizer has announced them.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm leading-6 text-ink/80">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-ink" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm leading-6 text-ink/70">
              Not sure whether an event is already listed? Search its name on the{' '}
              <Link href="/hackathons" className="font-semibold text-ink underline decoration-line underline-offset-2">
                all hackathons page
              </Link>{' '}
              first. If it is there but out of date, use the “Report listing” link on its page instead of submitting it
              again.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
