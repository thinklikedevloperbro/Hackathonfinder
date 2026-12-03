'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { Check, Mail as MailIcon, Send, Trash2, Users } from 'lucide-react';
import { apiFetch, swrFetcher } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import { MAIL_TEMPLATES, personalize, templateById } from '@/lib/mailTemplates';
import MailAutomation from './MailAutomation';
import { ActionStatus, Badge, Button, Empty, inputClass, labelClass, Loading, Notice, PageHeader, Panel, Pager, SearchInput, Segmented, Table, Td, Th, useAction, useConfirm } from './ui';
import type { Paged, UserRow } from './types';

type Mode = 'all' | 'ids' | 'self';
type Config = { configured: boolean; smtp: boolean; mailable: number };
type SendResult = { total: number; sent: number; failed: { email: string; error: string }[]; capped: boolean };

const PREVIEW = { name: 'Ananya', handle: 'ananya' };

export default function Mail() {
  const { data: config, isLoading: configLoading } = useSWR<Config>('/api/admin/mail', swrFetcher);
  const [mode, setMode] = useState<Mode>('all');
  const [templateId, setTemplateId] = useState<string>(MAIL_TEMPLATES[0].id);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<SendResult | null>(null);
  const { busy, error, done, setDone, run } = useAction();
  const [dialog, confirm] = useConfirm();

  const userKey = mode === 'ids' ? `/api/admin/users?q=${encodeURIComponent(q)}&show=real&sort=joined&page=${page}&limit=20` : null;
  const { data: users, isLoading: usersLoading } = useSWR<Paged<UserRow>>(userKey, swrFetcher, { keepPreviousData: true });

  const template = templateById(templateId);
  const finalSubject = template?.subject ?? subject;
  const finalMessage = template?.text ?? message;
  const recipients = mode === 'all' ? config?.mailable ?? 0 : mode === 'self' ? 1 : selected.length;
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggle = (id: string) => setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const selectVisible = () => {
    const usable = (users?.items ?? []).filter((u) => u.email && !u.banned && !u.isSample).map((u) => u.id);
    setSelected((ids) => Array.from(new Set([...ids, ...usable])));
  };

  const send = async () => {
    if (!recipients || !config?.configured) return;
    const okay = await confirm({
      title: `Send ${recipients} email${recipients === 1 ? '' : 's'}?`,
      body: (
        <>
          <p className="font-medium">{personalize(finalSubject, PREVIEW)}</p>
          <p className="mt-1">This really sends the email. You can review the results on this page afterwards.</p>
        </>
      ),
      confirmLabel: 'Send mail',
    });
    if (!okay) return;
    setResult(null);
    const sent = await run('send', () =>
      apiFetch<SendResult>('/api/admin/mail', {
        body: {
          recipients: { mode, ids: mode === 'ids' ? selected : undefined },
          template: templateId,
          subject: finalSubject || undefined,
          message: finalMessage || undefined,
        },
      })
    );
    if (!sent) return;
    setResult(sent);
    setDone(sent.failed.length ? `Sent ${sent.sent} of ${sent.total}. ${sent.failed.length} failed — see the list below.` : `Sent ${sent.sent} of ${sent.total} emails.`);
  };

  return (
    <div className="space-y-5">
      {dialog}
      <PageHeader
        title="Mail"
        description="Send a ready-made note or your own email to one, many or all users."
        actions={<Badge tone={config?.configured ? 'solid' : 'muted'}>{config?.smtp ? 'Gmail SMTP' : config?.configured ? 'Email ready' : 'Email not set up'}</Badge>}
      />

      <ActionStatus error={error} done={done} />

      {!configLoading && config && !config.configured && (
        <Notice>
          Set <strong>SMTP_USER</strong> and <strong>SMTP_PASS</strong> (or <strong>RESEND_API_KEY</strong>) in the environment. Until then emails only print in the server log.
        </Notice>
      )}

      <MailAutomation />

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Panel title="1. Who gets it">
            <div className="space-y-4">
              <Segmented
                label="Recipients"
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setResult(null);
                }}
                options={[
                  { value: 'all', label: 'All users', count: config?.mailable },
                  { value: 'ids', label: 'Pick users', count: selected.length },
                  { value: 'self', label: 'Just me (test)' },
                ]}
              />

              {mode === 'all' && (
                <p className="text-sm text-neutral-600">
                  Emails go to every real, active account with an address: <strong>{config?.mailable ?? '…'} users</strong>. Samples, banned and deleted accounts are skipped. Gmail
                  allows roughly 500 recipients a day from one mailbox, so send in batches if you have a large list.
                </p>
              )}
              {mode === 'self' && <p className="text-sm text-neutral-600">A test email goes only to your own admin address. Use this to check delivery before a real send.</p>}

              {mode === 'ids' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name, handle or email" />
                    <Button size="sm" onClick={selectVisible} disabled={!users?.items?.length}>
                      Select this page
                    </Button>
                    <Button size="sm" onClick={() => setSelected([])} disabled={!selected.length} icon={Trash2}>
                      Clear ({selected.length})
                    </Button>
                  </div>
                  {usersLoading && !users ? (
                    <Loading>Finding users…</Loading>
                  ) : users?.items?.length ? (
                    <>
                      <Table>
                        <thead>
                          <tr>
                            <Th className="w-10" />
                            <Th>User</Th>
                            <Th>Email</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.items.map((u) => {
                            const usable = Boolean(u.email) && !u.banned && !u.isSample;
                            return (
                              <tr key={u.id} className={cn(!usable && 'opacity-50')}>
                                <Td>
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-black"
                                    aria-label={`Select ${u.name || u.handle}`}
                                    checked={selectedSet.has(u.id)}
                                    disabled={!usable}
                                    onChange={() => toggle(u.id)}
                                  />
                                </Td>
                                <Td>
                                  <span className="font-medium">{u.name || u.handle}</span>
                                  <span className="block text-xs text-neutral-500">@{u.handle}</span>
                                </Td>
                                <Td className="break-all text-xs">{u.email || '—'}</Td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </Table>
                      <Pager page={users.page} pages={users.pages} total={users.total} onPage={setPage} />
                    </>
                  ) : (
                    <Empty title="No users found">Try a different search.</Empty>
                  )}
                </div>
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="2. What to send">
            <div className="space-y-4">
              <div className="space-y-2">
                {MAIL_TEMPLATES.map((t) => (
                  <label
                    key={t.id}
                    className={cn('flex cursor-pointer items-start gap-3 border px-3 py-2.5', templateId === t.id ? 'border-black bg-neutral-100' : 'border-neutral-300 hover:border-neutral-500')}
                  >
                    <input type="radio" name="mail-template" className="mt-1 h-4 w-4 accent-black" checked={templateId === t.id} onChange={() => setTemplateId(t.id)} />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{t.label}</span>
                      <span className="block text-xs text-neutral-500">{t.description}</span>
                    </span>
                  </label>
                ))}
                <label className={cn('flex cursor-pointer items-start gap-3 border px-3 py-2.5', templateId === 'custom' ? 'border-black bg-neutral-100' : 'border-neutral-300 hover:border-neutral-500')}>
                  <input type="radio" name="mail-template" className="mt-1 h-4 w-4 accent-black" checked={templateId === 'custom'} onChange={() => setTemplateId('custom')} />
                  <span>
                    <span className="block text-sm font-medium">Write my own</span>
                    <span className="block text-xs text-neutral-500">Your own subject and message</span>
                  </span>
                </label>
              </div>

              {templateId === 'custom' && (
                <div className="space-y-3 border-t border-neutral-200 pt-4">
                  <div>
                    <label htmlFor="mail-subject" className={labelClass}>
                      Subject
                    </label>
                    <input id="mail-subject" className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="A subject line" />
                  </div>
                  <div>
                    <label htmlFor="mail-message" className={labelClass}>
                      Message
                    </label>
                    <textarea id="mail-message" className={cn(inputClass, 'h-44 resize-y py-2')} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={5000} placeholder="Write your email. Use {{name}} to greet each person by first name." />
                    <p className="mt-1 text-xs text-neutral-500">Use {'{{name}}'} and {'{{handle}}'} to personalise it. Line breaks are kept.</p>
                  </div>
                </div>
              )}

              <div className="border-t border-neutral-200 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">Preview · merged for Ananya</p>
                <p className="text-sm font-medium">{personalize(finalSubject || '(no subject)', PREVIEW)}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">{personalize(finalMessage || '(no message)', PREVIEW)}</p>
                {template?.action && <p className="mt-2 text-sm font-semibold underline">[{template.action.label}]</p>}
              </div>

              <Button variant="primary" className="w-full" icon={Send} busy={busy === 'send'} disabled={!recipients || !config?.configured || !finalSubject || !finalMessage} onClick={() => void send()}>
                {recipients ? `Send ${recipients} email${recipients === 1 ? '' : 's'}` : 'Choose recipients'}
              </Button>
            </div>
          </Panel>
        </div>
      </div>

      {result && (
        <Panel title="Send result">
          <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Check className="h-4 w-4" aria-hidden="true" />
              <strong>{result.sent} sent</strong> of {result.total} attempted.
              {result.capped && <Badge>Only the first 5,000 were included</Badge>}
            </p>
            {result.failed.length > 0 && (
              <ul className="list-inside list-disc text-sm text-neutral-700">
                {result.failed.slice(0, 30).map((f) => (
                  <li key={f.email}>
                    {f.email || '(no address)'} — {f.error}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      )}

      <p className="flex items-center gap-2 text-xs text-neutral-500">
        <MailIcon className="h-3.5 w-3.5" aria-hidden="true" />
        Each email is delivered from the configured mailbox. Admin mail is recorded in the audit log.
        <Users className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
        Pick users to limit a send to a handful of accounts.
      </p>
    </div>
  );
}
