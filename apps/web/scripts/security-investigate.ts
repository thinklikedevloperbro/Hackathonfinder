/**
 * Investigates suspicious accounts and, only when asked, quarantines the confirmed ones.
 *
 *   pnpm --filter @hackathonfinder/web security:investigate                 # dry run: report only
 *   pnpm --filter @hackathonfinder/web security:investigate -- --days 120   # look further back
 *   pnpm --filter @hackathonfinder/web security:investigate -- --quarantine --yes
 *
 * Always writes an evidence file (security-evidence/<timestamp>.json, git-ignored) with each
 * flagged account's profile, posts, content flags and security events BEFORE changing anything.
 * Quarantine = banned + quarantinedAt + every session revoked. Nothing is ever deleted, and an
 * admin can release an account from the Security page.
 *
 * "Confirmed" is deliberately strict (see isConfirmedAbusive): a name from the incident, or a
 * disposable inbox together with probe-style signals. Everything else is listed for a human.
 *
 * Point MONGODB_URI at the database you mean to inspect. Run it against production only from a
 * trusted machine, and take a database backup first if you use --quarantine.
 */
import fs from 'node:fs';
import path from 'node:path';
import { AdminAction, connectDb, ContentFlag, disconnectDb, loadEnv, repoRoot, Reply, SecurityEvent, TeamPost, Thread, User, Win } from '@hackathonfinder/db';
import { normalizeAdminEmails } from '../src/lib/adminAccess';
import { assessAccount, isConfirmedAbusive, SUSPICIOUS_SCORE } from '../src/lib/security/assess';
import { maskEmail } from '../src/lib/security/email';

loadEnv();

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string, fallback: number) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? Number(args[i + 1]) || fallback : fallback;
};

async function main() {
  const days = value('days', 90);
  const minScore = value('min-score', SUSPICIOUS_SCORE);
  const quarantine = flag('quarantine');
  if (quarantine && !flag('yes')) {
    console.error('Refusing to quarantine without --yes. Run once without --quarantine and read the evidence file first.');
    process.exit(2);
  }

  await connectDb();
  const since = new Date(Date.now() - days * 24 * 60 * 60_000);
  const users = await User.find({ isSample: { $ne: true }, deletedAt: null, $or: [{ createdAt: { $gte: since } }, { riskScore: { $gte: minScore } }] })
    .select('name handle email emailVerified role banned quarantinedAt riskScore riskReasons createdAt lastLoginAt providers college bio about github linkedin')
    .lean();

  const flagged = users
    .map((u) => ({ u, report: assessAccount(u) }))
    .filter(({ report }) => report.score >= minScore)
    .sort((a, b) => b.report.score - a.report.score);

  const evidence = [];
  for (const { u, report } of flagged) {
    const id = u._id;
    const [threads, replies, wins, teamPosts, flags, events] = await Promise.all([
      Thread.find({ authorId: id }).select('title slug body createdAt hidden').lean(),
      Reply.find({ authorId: id }).select('body threadId createdAt').lean(),
      Win.find({ authorId: id }).select('projectName slug createdAt').lean(),
      TeamPost.find({ authorId: id }).select('idea createdAt').lean(),
      ContentFlag.find({ userId: id }).select('kind excerpt words createdAt').lean(),
      SecurityEvent.find({ userId: id }).select('type reason severity createdAt meta ipPrefix').lean(),
    ]);
    evidence.push({
      id: String(id),
      handle: u.handle,
      name: u.name,
      email: maskEmail(u.email),
      emailDomain: u.email?.split('@')[1] ?? '',
      verified: Boolean(u.emailVerified),
      oauth: (u.providers ?? []).map((p) => p.provider),
      role: u.role,
      banned: Boolean(u.banned),
      quarantined: Boolean(u.quarantinedAt),
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt ?? null,
      profile: { college: u.college, about: u.about, bio: u.bio, github: u.github, linkedin: u.linkedin },
      report,
      confirmed: isConfirmedAbusive(report) && u.role !== 'admin',
      content: { threads, replies, wins, teamPosts },
      flags,
      events,
    });
  }

  // Privilege check: every admin account, and admins that the ADMIN_EMAILS list doesn't explain.
  const allowed = new Set(normalizeAdminEmails(process.env.ADMIN_EMAILS));
  const admins = await User.find({ role: 'admin', deletedAt: null }).select('handle email emailVerified createdAt lastLoginAt').lean();
  const adminReport = admins.map((a) => ({
    handle: a.handle,
    email: maskEmail(a.email),
    onAdminList: Boolean(a.email && allowed.has(a.email.toLowerCase())),
    verified: Boolean(a.emailVerified),
    createdAt: a.createdAt,
    lastLoginAt: a.lastLoginAt ?? null,
  }));
  const recentAdminActions = await AdminAction.find({ createdAt: { $gte: since } })
    .select('adminHandle action targetType targetId summary createdAt')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  const roleChanges = recentAdminActions.filter((a) => a.action === 'user.role');

  const dir = path.join(repoRoot(), 'security-evidence');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(file, JSON.stringify({ generatedAt: new Date(), days, minScore, scanned: users.length, admins: adminReport, recentAdminActions, accounts: evidence }, null, 2), { mode: 0o600 });

  console.log(`Scanned ${users.length} accounts; ${flagged.length} scored ${minScore}+.`);
  for (const e of evidence) {
    console.log(
      `${e.confirmed ? 'CONFIRMED' : 'review   '}  ${String(e.report.score).padStart(3)}  @${e.handle.padEnd(24)} ${e.name.padEnd(24)} ${e.email.padEnd(28)} ${e.report.reasons.join(', ')}`
    );
  }
  console.log(`\nAdmins (${adminReport.length}):`);
  for (const a of adminReport) console.log(`  ${a.onAdminList ? 'listed  ' : 'UNLISTED'}  @${a.handle.padEnd(24)} ${a.email.padEnd(28)} last sign-in ${a.lastLoginAt ? new Date(a.lastLoginAt).toISOString() : 'never'}`);
  if (adminReport.some((a) => !a.onAdminList)) console.log('  ↑ UNLISTED admins were promoted in the admin panel. Confirm each one was intended.');
  console.log(`Role changes in the last ${days} days: ${roleChanges.length}${roleChanges.length ? ` (${roleChanges.map((r) => r.summary).join(' | ').slice(0, 400)})` : ''}`);
  console.log(`\nEvidence written to ${path.relative(repoRoot(), file)}`);

  const targets = evidence.filter((e) => e.confirmed && !e.quarantined);
  if (!quarantine) {
    console.log(`\nDry run: ${targets.length} account(s) would be quarantined. Re-run with --quarantine --yes to do it.`);
    return;
  }
  const now = new Date();
  for (const t of targets) {
    await User.updateOne(
      { _id: t.id, role: { $ne: 'admin' } },
      { $set: { quarantinedAt: now, quarantineReason: `Automated investigation: ${t.report.reasons.join(', ')}`.slice(0, 300), banned: true, sessionsRevokedAt: now } }
    );
    await SecurityEvent.create({
      type: 'account.quarantined',
      reason: 'investigation_script',
      severity: 'medium',
      userId: t.id,
      meta: { score: t.report.score, reasons: t.report.reasons.slice(0, 10), evidenceFile: path.basename(file) },
    });
  }
  console.log(`Quarantined ${targets.length} account(s). Review and hide their posts from Admin → Security → Suspicious accounts.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
