'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { Play, RotateCcw, Send } from 'lucide-react';
import { apiFetch, swrFetcher } from '@/lib/apiClient';
import { ActionStatus, Badge, Button, Loading, Notice, Panel, Stat, Table, Td, Th, When, useAction, useConfirm } from './ui';

type Step = {
  index: number;
  id: string;
  dayOffset: number;
  kind: string;
  subject: string;
  action: string | null;
};

type Summary = {
  enabled: boolean;
  configured: boolean;
  sequenceLength: number;
  sendHourIST: number;
  stats: {
    enrolled: number;
    active: number;
    paused: number;
    completed: number;
    stopped: number;
    due: number;
    unenrolled: number;
    nextSendAt: string | null;
  };
  steps: Step[];
};

type RunResult = {
  processed: number;
  sent: number;
  failed: number;
  stopped: number;
  skipped?: 'disabled' | 'no_due';
  summary: Summary;
};

type TestResult = { sent: boolean; to: string | null; summary: Summary };
type RestartResult = { status: 'enrolled' | 'already' | 'disabled' | 'skipped'; summary: Summary };
type ResumeResult = { resumed: number; summary: Summary };
type BackfillResult = { enrolled: number; remaining: number; summary: Summary };

const RESTART_TEXT: Record<RestartResult['status'], string> = {
  enrolled: 'Restarted. The welcome mail is on its way to your inbox.',
  already: 'Your enrollment already exists. Nothing was sent.',
  disabled: 'Automation is paused. Turn it on first.',
  skipped: 'Your admin account has no email address to send to.',
};

function dayLabel(dayOffset: number): string {
  if (dayOffset === 0) return 'Immediately';
  return dayOffset === 1 ? 'Day 1' : `Day ${dayOffset}`;
}

export default function MailAutomation() {
  const { data, error: loadError, isLoading, mutate } = useSWR<Summary>('/api/admin/mail/automation', swrFetcher);
  const { busy, error, done, run } = useAction();
  const [dialog, confirm] = useConfirm();
  const [lastRun, setLastRun] = useState<RunResult | null>(null);

  const toggle = async () => {
    if (!data) return;
    const next = await run(
      'toggle',
      () => apiFetch<Summary>('/api/admin/mail/automation', { method: 'PATCH', body: { enabled: !data.enabled } }),
      (result) => (result.enabled ? 'Onboarding mail is on.' : 'Onboarding mail is paused.')
    );
    if (next) await mutate(next, { revalidate: false });
  };

  const runNow = async () => {
    const result = await run('run', () => apiFetch<RunResult>('/api/admin/mail/automation', { body: { action: 'run' } }));
    if (!result) return;
    setLastRun(result);
    await mutate(result.summary, { revalidate: false });
  };

  const restart = async () => {
    const okay = await confirm({
      title: 'Restart onboarding mail for your account?',
      body: <p>This deletes your own enrollment and sends the welcome mail again. Other users are not affected.</p>,
      confirmLabel: 'Restart for me',
    });
    if (!okay) return;
    const result = await run('restart', () => apiFetch<RestartResult>('/api/admin/mail/automation', { body: { action: 'restart' } }), (r) => RESTART_TEXT[r.status]);
    if (result) await mutate(result.summary, { revalidate: false });
  };

  const resume = async () => {
    const result = await run(
      'resume',
      () => apiFetch<ResumeResult>('/api/admin/mail/automation', { body: { action: 'resume' } }),
      (r) => `${r.resumed} paused enrollment${r.resumed === 1 ? '' : 's'} resumed.`
    );
    if (result) await mutate(result.summary, { revalidate: false });
  };

  const backfill = async () => {
    const count = data?.stats.unenrolled ?? 0;
    if (!count) return;
    const okay = await confirm({
      title: `Queue onboarding mail for ${count} existing account${count === 1 ? '' : 's'}?`,
      body: (
        <p>
          They join at the welcome step. Nothing is sent yet: press <strong>Run due now</strong> or wait for the 09:00 IST job. New sign-ins already start automatically.
        </p>
      ),
      confirmLabel: 'Queue them',
    });
    if (!okay) return;
    const result = await run(
      'backfill',
      () => apiFetch<BackfillResult>('/api/admin/mail/automation', { body: { action: 'backfill' } }),
      (r) =>
        r.enrolled
          ? `Queued ${r.enrolled} account${r.enrolled === 1 ? '' : 's'}${r.remaining ? `; ${r.remaining} still to queue.` : '.'}`
          : 'No existing accounts needed queuing.'
    );
    if (result) await mutate(result.summary, { revalidate: false });
  };

  const testStep = async (step: Step) => {
    const result = await run(
      `test-${step.index}`,
      () => apiFetch<TestResult>('/api/admin/mail/automation', { body: { action: 'test', step: step.index } }),
      (r) => `Test sent to ${r.to ?? 'your inbox'}: ${step.subject}`
    );
    if (result) await mutate(result.summary, { revalidate: false });
  };

  if (isLoading && !data) {
    return (
      <Panel title="Automatic onboarding">
        <Loading>Loading the sequence…</Loading>
      </Panel>
    );
  }
  if (!data) {
    return (
      <Panel title="Automatic onboarding">
        <Notice>Could not load the automation settings{loadError instanceof Error ? `: ${loadError.message}` : '.'} Refresh the page to try again.</Notice>
      </Panel>
    );
  }

  return (
    <Panel
      title="Automatic onboarding"
      action={<Badge tone={data.enabled ? 'solid' : 'muted'}>{data.enabled ? 'Running' : 'Paused'}</Badge>}
    >
      {dialog}
      <div className="space-y-4">
        <ActionStatus error={error} done={done} />

        {!data.configured && (
          <Notice>
            Email is not configured yet, so sends will fail and the first failure retries automatically. Set <strong>SMTP_USER</strong> and <strong>SMTP_PASS</strong> (or{' '}
            <strong>RESEND_API_KEY</strong>) before a real launch.
          </Notice>
        )}

        <p className="text-sm text-neutral-600">
          A welcome mail goes out as soon as someone signs in, including an existing account on its next sign-in. Five more follow daily at {data.sendHourIST}:00 IST, then three at
          three-day gaps. The sequence stops after {data.sequenceLength} emails, or immediately when someone uses the stop link.
        </p>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Enrolled" value={data.stats.enrolled} hint="People who have started the sequence." />
          <Stat label="Active" value={data.stats.active} hint="Still waiting for their next email." />
          <Stat label="Due now" value={data.stats.due} hint="Ready to send the next time the job runs." />
          <Stat label="Finished" value={data.stats.completed} hint="Everyone who reached the last email." />
          <Stat label="Not started" value={data.stats.unenrolled} hint="Existing accounts that have not signed in since automation launched." />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant={data.enabled ? 'secondary' : 'primary'} busy={busy === 'toggle'} onClick={toggle}>
            {data.enabled ? 'Pause automation' : 'Turn automation on'}
          </Button>
          <Button busy={busy === 'run'} icon={Play} onClick={runNow} disabled={!data.enabled}>
            Run due now
          </Button>
          <Button busy={busy === 'restart'} icon={RotateCcw} onClick={restart} disabled={!data.enabled}>
            Restart for me
          </Button>
          {data.stats.paused > 0 && (
            <Button busy={busy === 'resume'} onClick={resume}>
              Resume paused ({data.stats.paused})
            </Button>
          )}
          {data.stats.unenrolled > 0 && (
            <Button busy={busy === 'backfill'} onClick={backfill}>
              Queue existing ({data.stats.unenrolled})
            </Button>
          )}
          {data.stats.nextSendAt && (
            <span className="text-xs text-neutral-500">
              Next send: <When at={data.stats.nextSendAt} />
            </span>
          )}
        </div>

        {data.stats.paused > 0 && (
          <Notice>
            {data.stats.paused} enrollment{data.stats.paused === 1 ? '' : 's'} paused after repeated delivery failures. Fix mail settings, then use <strong>Resume paused</strong> to
            try again.
          </Notice>
        )}

        {lastRun && (
          <Notice done={lastRun.sent > 0}>
            {lastRun.skipped === 'disabled'
              ? 'Automation is paused, so nothing was sent.'
              : lastRun.processed === 0
                ? 'Nothing was due right now.'
                : `${lastRun.sent} sent, ${lastRun.failed} failed, ${lastRun.stopped} stopped.`}
          </Notice>
        )}

        <Table>
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Email</Th>
              <Th className="w-28">Test</Th>
            </tr>
          </thead>
          <tbody>
            {data.steps.map((step) => (
              <tr key={step.id}>
                <Td className="whitespace-nowrap text-xs text-neutral-600">{dayLabel(step.dayOffset)}</Td>
                <Td>
                  <p className="font-medium">{step.subject}</p>
                  <p className="text-xs text-neutral-500">
                    {step.kind}
                    {step.action ? ` · ${step.action}` : ''}
                  </p>
                </Td>
                <Td right>
                  <Button size="sm" icon={Send} busy={busy === `test-${step.index}`} onClick={() => testStep(step)}>
                    Send to me
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Panel>
  );
}
