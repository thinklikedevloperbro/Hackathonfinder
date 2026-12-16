'use client';

import { useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { Ban, Fingerprint, LogOut, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import type { Paged } from './types';
import {
  ActionStatus,
  Badge,
  Button,
  Empty,
  ErrorBox,
  inputClass,
  labelClass,
  Loading,
  num,
  PageHeader,
  Pager,
  Panel,
  SearchInput,
  Segmented,
  Select,
  Stat,
  Table,
  Td,
  Th,
  useAction,
  useConfirm,
  When,
} from './ui';

type View = 'overview' | 'events' | 'pending' | 'suspicious' | 'blocks';

interface Overview {
  stats: Record<string, number>;
  byReason: { type: string; reason: string; count: number; last: string }[];
  timeline: { day: string; count: number; high: number }[];
  config: { proxyHeader: string; alerts: boolean; proxyHeaders: Record<string, string> | null };
}

interface EventRow {
  id: string;
  type: string;
  reason: string;
  severity: 'info' | 'low' | 'medium' | 'high';
  userId: string | null;
  email: string;
  domain: string;
  network: string;
  device: string;
  path: string;
  meta: Record<string, unknown>;
  at: string;
}

interface PendingRow {
  id: string;
  name: string;
  email: string;
  domain: string;
  network: string;
  riskScore: number;
  riskReasons: string[];
  sends: number;
  attempts: number;
  createdAt: string;
  expiresAt: string;
}

interface SuspiciousRow {
  id: string;
  name: string;
  handle: string;
  email: string;
  domain: string;
  verified: boolean;
  oauth: boolean;
  role: string;
  banned: boolean;
  quarantinedAt: string | null;
  quarantineReason: string;
  score: number;
  reasons: string[];
  disposable: boolean;
  incidentName: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  content: { threads: number; replies: number; wins: number; teamPosts: number };
  flags: number;
  events: number;
  device: string;
  accountsOnDevice: number;
}

interface BlockRow {
  id: string;
  kind: string;
  label: string;
  reason: string;
  by: string;
  createdAt: string;
  expiresAt: string;
}

/** Security: suspicious sign-ups, blocked disposable emails, OTP failures, rate limits, rejected input, quarantine and blocks. */
export default function Security() {
  const [view, setView] = useState<View>('overview');
  return (
    <div className="space-y-4">
      <PageHeader
        title="Security"
        description="Sign-up abuse, code guessing, rate limits and injection attempts. Emails are masked and IPs are shown only as their network."
      />
      <Segmented
        label="Section"
        value={view}
        onChange={setView}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'events', label: 'Event log' },
          { value: 'suspicious', label: 'Suspicious accounts' },
          { value: 'pending', label: 'Pending sign-ups' },
          { value: 'blocks', label: 'Blocks' },
        ]}
      />
      {view === 'overview' && <OverviewView onOpen={setView} />}
      {view === 'events' && <EventsView />}
      {view === 'suspicious' && <SuspiciousView />}
      {view === 'pending' && <PendingView />}
      {view === 'blocks' && <BlocksView />}
    </div>
  );
}

function SeverityBadge({ s }: { s: EventRow['severity'] }) {
  return <Badge tone={s === 'high' || s === 'medium' ? 'solid' : s === 'low' ? 'outline' : 'muted'}>{s}</Badge>;
}

function OverviewView({ onOpen }: { onOpen: (v: View) => void }) {
  const { data, error, isLoading } = useSWR<Overview>('/api/admin/security', { refreshInterval: 60_000 });
  if (error) return <ErrorBox>{error.message}</ErrorBox>;
  if (isLoading || !data) return <Loading />;
  const s = data.stats;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Stat label="Events (24h)" value={num(s.events24h)} />
        <Stat label="Disposable blocked" value={num(s.blockedDisposable24h)} sub={`${num(s.blockedDisposable7d)} in 7 days`} />
        <Stat label="Wrong codes (24h)" value={num(s.otpFailed24h)} sub={`${num(s.otpLocked24h)} codes locked`} />
        <Stat label="Rate limited (24h)" value={num(s.rateLimited24h)} />
        <Stat label="Malicious input" value={num(s.malicious24h)} sub={`${num(s.malicious7d)} in 7 days`} />
        <Stat label="Bots trapped (24h)" value={num(s.botTrapped24h)} />
        <Stat label="Failed sign-ins (24h)" value={num(s.loginFailed24h)} />
        <Stat label="Sign-ups started (24h)" value={num(s.registrations24h)} />
        <Stat label="Pending sign-ups" value={num(s.pending)} sub={`${num(s.pendingHighRisk)} high risk`} />
        <Stat label="Quarantined" value={num(s.quarantined)} />
        <Stat label="Active blocks" value={num(s.activeBlocks)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Last 7 days, by reason" flush action={<Button size="sm" onClick={() => onOpen('events')}>Open the log</Button>}>
          {data.byReason.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Type</Th>
                  <Th>Reason</Th>
                  <Th right>Count</Th>
                  <Th>Last</Th>
                </tr>
              </thead>
              <tbody>
                {data.byReason.map((r) => (
                  <tr key={`${r.type}:${r.reason}`}>
                    <Td className="font-mono text-xs">{r.type}</Td>
                    <Td className="font-mono text-xs">{r.reason}</Td>
                    <Td right>{num(r.count)}</Td>
                    <Td>
                      <When at={r.last} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty title="Nothing recorded this week" />
          )}
        </Panel>
        <Panel title="Medium and high severity, per day (IST)" flush>
          {data.timeline.length ? (
            <Table>
              <thead>
                <tr>
                  <Th>Day</Th>
                  <Th right>Events</Th>
                  <Th right>High</Th>
                </tr>
              </thead>
              <tbody>
                {data.timeline.map((t) => (
                  <tr key={t.day}>
                    <Td>{t.day}</Td>
                    <Td right>{num(t.count)}</Td>
                    <Td right>{num(t.high)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <Empty title="Quiet week" />
          )}
        </Panel>
      </div>
      <p className="text-xs text-neutral-500">
        Client IPs come from the <span className="font-mono">{data.config.proxyHeader}</span> header. Alert emails are {data.config.alerts ? 'on (at most one an hour)' : 'off'}.
      </p>
      {data.config.proxyHeaders && (
        <Panel title="Proxy headers on this request (networks only)">
          <ul className="space-y-1 font-mono text-xs">
            {Object.entries(data.config.proxyHeaders).map(([k, v]) => (
              <li key={k}>
                {k}: {v}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-500">
            Your own network should appear in the header the app trusts. Behind Cloudflare set TRUST_PROXY_HEADER=cf-connecting-ip; if only
            X-Forwarded-For carries it, set TRUST_PROXY_HEADER=x-forwarded-for and TRUSTED_PROXY_COUNT to the number of proxies.
          </p>
        </Panel>
      )}
    </div>
  );
}

function EventsView() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState<'' | 'info' | 'low' | 'medium' | 'high'>('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ view: 'events', q, type, severity, page: String(page) });
  const { data, error, isLoading } = useSWR<Paged<EventRow>>(`/api/admin/security?${params}`, { keepPreviousData: true });
  const reset = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={reset(setQ)} placeholder="Exact email, IP, domain, account id or device:abc123" />
        <Select
          label="Type"
          value={type}
          onChange={reset(setType)}
          className="w-52"
          options={[
            { value: '', label: 'All types' },
            { value: 'registration.blocked', label: 'Blocked sign-ups' },
            { value: 'registration.started', label: 'Sign-ups started' },
            { value: 'otp.failed', label: 'Wrong codes' },
            { value: 'otp.locked', label: 'Codes locked' },
            { value: 'rate_limited', label: 'Rate limited' },
            { value: 'input.malicious', label: 'Malicious input' },
            { value: 'login.failed', label: 'Failed sign-ins' },
            { value: 'login.locked', label: 'Sign-in lockouts' },
            { value: 'content.cap', label: 'Daily caps hit' },
            { value: 'content.link_blocked', label: 'Links blocked' },
            { value: 'csrf.blocked', label: 'Cross-site writes' },
            { value: 'block.hit', label: 'Blocked requests' },
            { value: 'account.quarantined', label: 'Quarantines' },
          ]}
        />
        <Select
          label="Severity"
          value={severity}
          onChange={reset(setSeverity)}
          className="w-36"
          options={[
            { value: '', label: 'Any severity' },
            { value: 'high', label: 'High' },
            { value: 'medium', label: 'Medium' },
            { value: 'low', label: 'Low' },
            { value: 'info', label: 'Info' },
          ]}
        />
      </div>
      {error && <ErrorBox>{error.message}</ErrorBox>}
      {isLoading && !data ? (
        <Loading />
      ) : data?.items.length ? (
        <Panel flush>
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Severity</Th>
                <Th>Type / reason</Th>
                <Th>Who</Th>
                <Th>Network / device</Th>
                <Th>Details</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((e) => (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap">
                    <When at={e.at} />
                  </Td>
                  <Td>
                    <SeverityBadge s={e.severity} />
                  </Td>
                  <Td>
                    <span className="block font-mono text-xs">{e.type}</span>
                    <span className="block font-mono text-xs text-neutral-500">{e.reason}</span>
                  </Td>
                  <Td className="text-xs">
                    {e.userId ? (
                      <Link href={`/admin/users/${e.userId}`} className="underline">
                        account
                      </Link>
                    ) : null}{' '}
                    {e.email}
                  </Td>
                  <Td className="font-mono text-xs">
                    {e.network}
                    {e.device && (
                      <button type="button" className="block underline" title="Show everything from this device" onClick={() => reset(setQ)(`device:${e.device}`)}>
                        device:{e.device}
                      </button>
                    )}
                  </Td>
                  <Td className="max-w-md break-words text-xs text-neutral-600">
                    {e.path && <span className="mr-2 font-mono">{e.path}</span>}
                    {Object.entries(e.meta)
                      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
                      .join(' · ')}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      ) : (
        <Empty title="No events match" />
      )}
      {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
    </div>
  );
}

function SuspiciousView() {
  const [minScore, setMinScore] = useState('30');
  const [days, setDays] = useState('90');
  const [quarantined, setQuarantined] = useState<'0' | '1'>('0');
  const key = `/api/admin/security?${new URLSearchParams({ view: 'suspicious', minScore, days, quarantined })}`;
  const { data, error, isLoading, mutate } = useSWR<{ items: SuspiciousRow[]; scanned: number }>(key);
  const { busy, error: actionError, done, run } = useAction();
  const [dialog, confirm] = useConfirm();

  const act = async (u: SuspiciousRow, action: 'quarantine' | 'release' | 'revoke_sessions' | 'block_device') => {
    const ok = await confirm(
      action === 'quarantine'
        ? {
            title: `Quarantine @${u.handle}?`,
            body: 'They are signed out everywhere and can’t sign in or post. A snapshot of their profile, posts and security events is kept in the audit log. Nothing is deleted, and you can release them later.',
            reason: { label: 'Reason', placeholder: 'e.g. disposable email, probe name, template injection', required: true },
            checkbox: { label: 'Also hide what they posted', defaultChecked: true },
            confirmLabel: 'Quarantine',
          }
        : action === 'release'
          ? { title: `Release @${u.handle}?`, body: 'They can sign in and post again.', checkbox: { label: 'Also put back posts that were hidden', defaultChecked: true }, confirmLabel: 'Release' }
          : action === 'block_device'
            ? {
                title: `Block the device @${u.handle} signed up from?`,
                body: `For 30 days, sign-ups, code requests and sign-ins from that browser are refused${u.accountsOnDevice > 1 ? ` (${u.accountsOnDevice} accounts signed up from it)` : ''}. A determined bot can change its device, so this slows abuse rather than stopping it.`,
                reason: { label: 'Reason', required: true },
                confirmLabel: 'Block device',
              }
            : { title: `Sign @${u.handle} out everywhere?`, body: 'Every session ends; they can sign in again.', confirmLabel: 'Sign out' }
    );
    if (!ok) return;
    await run(
      `${action}:${u.id}`,
      () => apiFetch(`/api/admin/security/users/${u.id}`, { method: 'POST', body: { action, reason: ok.reason, hideContent: ok.checked } }),
      action === 'quarantine'
        ? `@${u.handle} quarantined.`
        : action === 'release'
          ? `@${u.handle} released.`
          : action === 'block_device'
            ? `The sign-up device of @${u.handle} is blocked for 30 days.`
            : `@${u.handle} signed out everywhere.`
    );
    void mutate();
  };

  return (
    <div className="space-y-3">
      {dialog}
      <p className="text-sm text-neutral-600">
        Accounts scored from their name, email and sign-up signals: probe-style names, disposable domains, many sign-ups from one network, and names from the
        current incident. A score is a lead, not a verdict: open the account before quarantining.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          label="Minimum score"
          value={minScore}
          onChange={setMinScore}
          className="w-40"
          options={[
            { value: '20', label: 'Score 20+' },
            { value: '30', label: 'Score 30+' },
            { value: '50', label: 'Score 50+' },
            { value: '70', label: 'Score 70+' },
          ]}
        />
        <Select
          label="Joined"
          value={days}
          onChange={setDays}
          className="w-44"
          options={[
            { value: '7', label: 'Joined in 7 days' },
            { value: '30', label: 'Joined in 30 days' },
            { value: '90', label: 'Joined in 90 days' },
            { value: '365', label: 'Joined in a year' },
          ]}
        />
        <Select
          label="Quarantined"
          value={quarantined}
          onChange={setQuarantined}
          className="w-52"
          options={[
            { value: '0', label: 'Hide quarantined' },
            { value: '1', label: 'Include quarantined' },
          ]}
        />
      </div>
      <ActionStatus error={actionError} done={done} />
      {error && <ErrorBox>{error.message}</ErrorBox>}
      {isLoading || !data ? (
        <Loading />
      ) : data.items.length ? (
        <Panel flush title={`${data.items.length} flagged of ${num(data.scanned)} scanned`}>
          <Table>
            <thead>
              <tr>
                <Th>Account</Th>
                <Th right>Score</Th>
                <Th>Signals</Th>
                <Th>Activity</Th>
                <Th>Joined</Th>
                <Th right>Actions</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((u) => (
                <tr key={u.id}>
                  <Td>
                    <Link href={`/admin/users/${u.id}`} className="font-medium underline">
                      {u.name}
                    </Link>
                    <span className="block text-xs text-neutral-500">
                      @{u.handle} · {u.email}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {u.quarantinedAt && <Badge tone="solid">quarantined</Badge>}
                      {u.banned && !u.quarantinedAt && <Badge tone="solid">banned</Badge>}
                      {!u.verified && !u.oauth && <Badge>unverified</Badge>}
                      {u.role !== 'student' && <Badge>{u.role}</Badge>}
                    </span>
                  </Td>
                  <Td right className="font-semibold tabular-nums">
                    {u.score}
                  </Td>
                  <Td className="max-w-xs">
                    <span className="flex flex-wrap gap-1">
                      {u.reasons.map((r) => (
                        <Badge key={r} tone={r === 'disposable_email' || r === 'incident_name' ? 'solid' : 'muted'}>
                          {r.replace(/_/g, ' ')}
                        </Badge>
                      ))}
                    </span>
                  </Td>
                  <Td className="text-xs text-neutral-600">
                    {u.content.threads} threads · {u.content.replies} replies · {u.content.wins} stories · {u.content.teamPosts} team posts
                    <span className="block">
                      {u.flags} flags · {u.events} security events
                    </span>
                    {u.accountsOnDevice > 1 && <span className="block font-semibold text-black">{u.accountsOnDevice} accounts from the same device</span>}
                  </Td>
                  <Td className="whitespace-nowrap text-xs">
                    <When at={u.createdAt} time={false} />
                  </Td>
                  <Td right>
                    <span className="flex flex-wrap justify-end gap-1">
                      {u.quarantinedAt ? (
                        <Button size="sm" icon={ShieldCheck} busy={busy === `release:${u.id}`} onClick={() => void act(u, 'release')}>
                          Release
                        </Button>
                      ) : (
                        <Button size="sm" variant="primary" icon={ShieldAlert} busy={busy === `quarantine:${u.id}`} onClick={() => void act(u, 'quarantine')}>
                          Quarantine
                        </Button>
                      )}
                      <Button size="sm" icon={LogOut} busy={busy === `revoke_sessions:${u.id}`} onClick={() => void act(u, 'revoke_sessions')}>
                        Sign out
                      </Button>
                      {u.device && (
                        <Button size="sm" icon={Fingerprint} busy={busy === `block_device:${u.id}`} onClick={() => void act(u, 'block_device')}>
                          Block device
                        </Button>
                      )}
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      ) : (
        <Empty title="No suspicious accounts at this score" />
      )}
    </div>
  );
}

function PendingView() {
  const [page, setPage] = useState(1);
  const key = `/api/admin/security?view=pending&page=${page}`;
  const { data, error, isLoading, mutate } = useSWR<Paged<PendingRow>>(key, { keepPreviousData: true });
  const { busy, error: actionError, done, run } = useAction();
  const discard = async (p: PendingRow) => {
    await run(`del:${p.id}`, () => apiFetch(`/api/admin/security/pending/${p.id}`, { method: 'DELETE' }), 'Pending sign-up discarded.');
    void mutate();
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600">
        Sign-ups waiting for their emailed code. No account or profile exists for them yet; they disappear on their own after 24 hours.
      </p>
      <ActionStatus error={actionError} done={done} />
      {error && <ErrorBox>{error.message}</ErrorBox>}
      {isLoading && !data ? (
        <Loading />
      ) : data?.items.length ? (
        <Panel flush>
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Network</Th>
                <Th right>Risk</Th>
                <Th>Signals</Th>
                <Th right>Codes / tries</Th>
                <Th>Started</Th>
                <Th right />
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => (
                <tr key={p.id}>
                  <Td>{p.name}</Td>
                  <Td className="text-xs">{p.email}</Td>
                  <Td className="font-mono text-xs">{p.network}</Td>
                  <Td right className="tabular-nums">
                    {p.riskScore}
                  </Td>
                  <Td>
                    <span className="flex flex-wrap gap-1">
                      {p.riskReasons.map((r) => (
                        <Badge key={r} tone="muted">
                          {r.replace(/_/g, ' ')}
                        </Badge>
                      ))}
                    </span>
                  </Td>
                  <Td right className="tabular-nums">
                    {p.sends} / {p.attempts}
                  </Td>
                  <Td className="whitespace-nowrap text-xs">
                    <When at={p.createdAt} />
                  </Td>
                  <Td right>
                    <Button size="sm" icon={Trash2} busy={busy === `del:${p.id}`} onClick={() => void discard(p)}>
                      Discard
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      ) : (
        <Empty title="No pending sign-ups" />
      )}
      {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
    </div>
  );
}

function BlocksView() {
  const { data, error, isLoading, mutate } = useSWR<{ items: BlockRow[] }>('/api/admin/security?view=blocks');
  const { busy, error: actionError, fields, done, run } = useAction();
  const [form, setForm] = useState({ kind: 'ip', value: '', hours: '24', reason: '' });
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await run(
      'add',
      () => apiFetch('/api/admin/security/blocks', { body: { kind: form.kind, value: form.value, hours: Number(form.hours), reason: form.reason } }),
      'Block added.'
    );
    if (res) {
      setForm((f) => ({ ...f, value: '', reason: '' }));
      void mutate();
    }
  };
  const remove = async (b: BlockRow) => {
    await run(`del:${b.id}`, () => apiFetch(`/api/admin/security/blocks/${b.id}`, { method: 'DELETE' }), 'Block removed.');
    void mutate();
  };
  return (
    <div className="space-y-4">
      <Panel title="Add a temporary block">
        <form onSubmit={add} className="grid gap-3 md:grid-cols-[140px_1fr_140px_1fr_auto] md:items-end">
          <label className="block">
            <span className={labelClass}>What</span>
            <select className={inputClass} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="ip">IP address</option>
              <option value="email">Email</option>
              <option value="domain">Email domain</option>
              <option value="user">Account id</option>
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Value</span>
            <input className={inputClass} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="203.0.113.7, name@example.com, example.com" required />
          </label>
          <label className="block">
            <span className={labelClass}>For</span>
            <select className={inputClass} value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })}>
              <option value="1">1 hour</option>
              <option value="24">1 day</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
              <option value="2160">90 days</option>
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Reason</span>
            <input className={inputClass} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={300} />
          </label>
          <Button type="submit" variant="primary" icon={Ban} busy={busy === 'add'}>
            Block
          </Button>
        </form>
        <p className="mt-2 text-xs text-neutral-500">
          IPs and emails are stored only as keyed hashes. Blocked requests can’t sign up, sign in, request codes or post.
        </p>
      </Panel>
      <ActionStatus error={actionError} done={done} fields={fields} />
      {error && <ErrorBox>{error.message}</ErrorBox>}
      {isLoading || !data ? (
        <Loading />
      ) : data.items.length ? (
        <Panel flush title="Active blocks">
          <Table>
            <thead>
              <tr>
                <Th>Kind</Th>
                <Th>Target</Th>
                <Th>Reason</Th>
                <Th>By</Th>
                <Th>Until</Th>
                <Th right />
              </tr>
            </thead>
            <tbody>
              {data.items.map((b) => (
                <tr key={b.id}>
                  <Td>
                    <Badge>{b.kind}</Badge>
                  </Td>
                  <Td className="font-mono text-xs">{b.label}</Td>
                  <Td className="text-xs">{b.reason}</Td>
                  <Td className="text-xs">{b.by ? `@${b.by}` : ''}</Td>
                  <Td className="whitespace-nowrap text-xs">
                    <When at={b.expiresAt} />
                  </Td>
                  <Td right>
                    <Button size="sm" busy={busy === `del:${b.id}`} onClick={() => void remove(b)}>
                      Remove
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      ) : (
        <Empty title="No active blocks" />
      )}
    </div>
  );
}
