// Integration tests against a throwaway in-memory MongoDB (mongodb-memory-server). Nothing here
// touches a real database, mail server or Cloudflare. Run with the react-server condition so the
// server-only marker resolves (see the "test" script in package.json).
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { NextRequest } from 'next/server';

let mongo: MongoMemoryServer;
const mails: { to: string; subject: string; body: string }[] = [];
const realLog = console.log;

// Loaded after the environment points at the in-memory database.
let db: typeof import('@hackathonfinder/db');
let limiter: typeof import('../rateLimit');
let registerRoute: typeof import('../../app/api/auth/register/route');
let verifyRoute: typeof import('../../app/api/auth/otp/verify/route');
let sendRoute: typeof import('../../app/api/auth/otp/send/route');
let policy: typeof import('./accountPolicy');
let auth: typeof import('../auth');

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri();
  process.env.MONGODB_DB = 'hf-security-test';
  process.env.NEXTAUTH_SECRET = 'test-secret-for-security-tests';
  process.env.SMTP_USER = '';
  process.env.RESEND_API_KEY = '';
  process.env.SECURITY_ALERTS = 'off';
  process.env.NEXTAUTH_URL = 'http://localhost:3000';
  // Without a mail transport, sendEmail prints the message in development: capture it.
  console.log = (...args: unknown[]) => {
    const text = args.map(String).join(' ');
    const m = text.match(/\[email\] To: (\S+)[\s\S]*?\[email\] Subject: ([^\n]*)\n([\s\S]*)/);
    if (m) mails.push({ to: m[1], subject: m[2], body: m[3] });
    else realLog(...args);
  };
  db = await import('@hackathonfinder/db');
  await db.connectDb();
  await Promise.all(db.ALL_MODELS.map((m) => m.init()));
  limiter = await import('../rateLimit');
  registerRoute = await import('../../app/api/auth/register/route');
  verifyRoute = await import('../../app/api/auth/otp/verify/route');
  sendRoute = await import('../../app/api/auth/otp/send/route');
  policy = await import('./accountPolicy');
  auth = await import('../auth');
});

after(async () => {
  console.log = realLog;
  await db?.disconnectDb?.().catch(() => undefined);
  const mongoose = (await import('mongoose')).default;
  await mongoose.disconnect();
  await mongo?.stop();
});

let ipCounter = 10;
const freshIp = () => `198.51.100.${ipCounter++}`;

function post(path: string, body: unknown, opts: { ip?: string; origin?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'localhost:3000',
      origin: opts.origin ?? 'http://localhost:3000',
      'x-real-ip': opts.ip ?? freshIp(),
      'user-agent': 'Mozilla/5.0 (Macintosh) test',
      ...(opts.headers ?? {}),
    },
    body: JSON.stringify(body),
  });
}

const call = async (handler: (req: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>, req: NextRequest) => {
  const res = await handler(req, { params: Promise.resolve({}) });
  return { status: res.status, body: (await res.json()) as Record<string, unknown> & { error?: { code: string; message: string } }, headers: res.headers };
};

const codeFor = (email: string) => {
  const mail = [...mails].reverse().find((m) => m.to === email && /code/i.test(m.subject));
  return mail?.subject.match(/(\d{6})/)?.[1];
};

/** Lets fire-and-forget security events finish writing. */
const settle = () => new Promise((r) => setTimeout(r, 150));

// ---------- Distributed rate limiting ----------

test('the shared limiter allows exactly the limit under 40 concurrent requests', async () => {
  const key = `test:concurrent:${Date.now()}`;
  const results = await Promise.all(Array.from({ length: 40 }, () => limiter.rateLimit(key, 10, 60_000)));
  assert.equal(results.filter(Boolean).length, 10);
});

test('limits live in MongoDB: clearing process memory (a restart) does not reset them', async () => {
  const key = `test:persist:${Date.now()}`;
  for (let i = 0; i < 3; i++) assert.equal(await limiter.rateLimit(key, 3, 60_000), true);
  limiter.resetMemoryLimiter();
  assert.equal(await limiter.rateLimit(key, 3, 60_000), false);
  assert.ok((await db.RateLimitBucket.countDocuments({ key: new RegExp(`^${key}`) })) >= 1);
});

test('cooldowns are shared and expire', async () => {
  await limiter.lockFor('test-lock', 2_000);
  assert.ok((await limiter.lockedFor('test-lock')) > 0);
  await limiter.unlock('test-lock');
  assert.equal(await limiter.lockedFor('test-lock'), 0);
});

test('peek checks a limit without counting, so only failures (counted with hit) use it up', async () => {
  const rule = { key: `test:peek:${Date.now()}`, limit: 2, windowMs: 60_000 };
  for (let i = 0; i < 20; i++) assert.equal((await limiter.peek(rule)).allowed, true, 'successful sign-ins never count');
  await limiter.hit(rule);
  await limiter.hit(rule);
  assert.equal((await limiter.peek(rule)).allowed, false, 'two failures reach the limit');
  assert.equal((await limiter.peekAll([{ ...rule, key: `${rule.key}:other` }, rule])).key, rule.key);
});

// ---------- Suspicious registrations ----------

test('the hidden trap field: bots get a normal answer, but nothing is created or emailed', async () => {
  const email = 'bot.trap@gmail.com';
  const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'Trap Bot', email, password: 'abc12345', website2: 'http://spam.example' }));
  assert.equal(res.status, 200);
  assert.equal(res.body.requiresVerification, true);
  assert.equal(await db.PendingRegistration.countDocuments({ email }), 0);
  assert.equal(mails.filter((m) => m.to === email).length, 0);
  await settle();
  assert.ok(await db.SecurityEvent.exists({ type: 'registration.blocked', reason: 'honeypot' }));
});

test('disposable emails are refused and logged', async () => {
  const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'QA Probe', email: 'probe@guerrillamailblock.com', password: 'abc12345' }));
  assert.equal(res.status, 400);
  assert.match(res.body.error!.message, /permanent email/);
  assert.equal(await db.PendingRegistration.countDocuments({ email: 'probe@guerrillamailblock.com' }), 0);
  assert.equal(await db.User.countDocuments({ email: 'probe@guerrillamailblock.com' }), 0);
  await settle();
  assert.ok(await db.SecurityEvent.exists({ type: 'registration.blocked', reason: 'disposable_email' }));
});

test('template and HTML injection in the name are refused and logged', async () => {
  for (const name of ['{{7*7}}', '${7*7}', '<img src=x onerror=alert(1)>', '<%= 7*7 %>']) {
    const res = await call(registerRoute.POST, post('/api/auth/register', { name, email: `t${ipCounter}@gmail.com`, password: 'abc12345' }));
    assert.equal(res.status, 400, name);
  }
  await settle();
  assert.ok(await db.SecurityEvent.exists({ type: 'registration.blocked', reason: 'template_syntax' }));
  assert.ok(await db.SecurityEvent.exists({ type: 'registration.blocked', reason: 'html_tag' }));
  assert.equal(await db.User.countDocuments({ name: /\{\{|<|\$\{/ }), 0);
});

test('sign-up creates no account or profile until the code is entered', async () => {
  const email = 'ananya.sharma@gmail.com';
  const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'Ananya Sharma', email, password: 'abc12345' }));
  assert.equal(res.status, 200);
  assert.equal(res.body.requiresVerification, true);
  assert.equal('code' in res.body || JSON.stringify(res.body).match(/\d{6}/) !== null, false, 'the code is never in the response');
  assert.equal(await db.User.countDocuments({ email }), 0);
  const pending = await db.PendingRegistration.findOne({ email }).select('+otpHash +passwordHash').lean();
  assert.ok(pending);
  assert.notEqual(pending!.otpHash, codeFor(email), 'only a hash of the code is stored');
  assert.match(pending!.otpHash, /^[a-f0-9]{64}$/);
});

test('a duplicate sign-up for the same mailbox (dots, +tag) keeps one pending record', async () => {
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Rahul Patil', email: 'rahul.patil@gmail.com', password: 'abc12345' }));
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Rahul Patil', email: 'rahulpatil+hf@gmail.com', password: 'abc12345' }));
  assert.equal(await db.PendingRegistration.countDocuments({ emailCanonical: 'rahulpatil@gmail.com' }), 1);
});

test('signing up with an existing address looks the same as a new sign-up (no enumeration)', async () => {
  await db.User.create({ name: 'Existing Student', email: 'existing@gmail.com', handle: 'existing-student', emailVerified: new Date() });
  const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'Someone Else', email: 'existing@gmail.com', password: 'abc12345' }));
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body).sort(), ['email', 'mailSent', 'ok', 'requiresVerification', 'resendAfter']);
  assert.equal(await db.PendingRegistration.countDocuments({ email: 'existing@gmail.com' }), 0);
  assert.ok(mails.some((m) => m.to === 'existing@gmail.com' && /already have/.test(m.subject)));
});

test('cross-site sign-up requests are refused (CSRF)', async () => {
  const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'Evil Site', email: 'x1@gmail.com', password: 'abc12345' }, { origin: 'https://evil.example' }));
  assert.equal(res.status, 403);
});

test('per-IP sign-up limit holds even when X-Forwarded-For is rotated', async () => {
  const ip = freshIp();
  const statuses: number[] = [];
  for (let i = 0; i < 7; i++) {
    const req = post('/api/auth/register', { name: 'Burst Student', email: `burst${i}@gmail.com`, password: 'abc12345' }, { ip, headers: { 'x-forwarded-for': `10.0.0.${i}, ${ip}` } });
    statuses.push((await call(registerRoute.POST, req)).status);
  }
  assert.deepEqual(statuses.slice(0, 5), [200, 200, 200, 200, 200]);
  assert.equal(statuses[5], 429);
  assert.equal(statuses[6], 429);
});

// ---------- OTP abuse ----------

test('the right code creates a verified account once; the code is single use', async () => {
  const email = 'meera.k@gmail.com';
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Meera K', email, password: 'abc12345' }));
  const code = codeFor(email)!;
  assert.match(code, /^\d{6}$/);
  const ok = await call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code, password: 'abc12345' }));
  assert.equal(ok.status, 200);
  const user = await db.User.findOne({ email }).lean();
  assert.ok(user?.emailVerified);
  assert.equal(user?.role, 'student');
  assert.equal(await db.PendingRegistration.countDocuments({ email }), 0);
  const again = await call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code }));
  assert.equal(again.status, 400);
});

test('five wrong codes lock the code, and the right one no longer works', async () => {
  const email = 'karan.v@gmail.com';
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Karan V', email, password: 'abc12345' }));
  const code = codeFor(email)!;
  const wrong = code === '000000' ? '111111' : '000000';
  const ip = freshIp();
  for (let i = 0; i < 5; i++) await call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code: wrong }, { ip }));
  const res = await call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code }, { ip }));
  assert.equal(res.status, 400);
  assert.match(res.body.error!.message, /Too many wrong codes/);
  assert.equal(await db.User.countDocuments({ email }), 0);
  await settle();
  assert.ok(await db.SecurityEvent.exists({ type: 'otp.locked' }));
});

test('parallel guessing cannot exceed the attempt budget', async () => {
  const email = 'parallel.guess@gmail.com';
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Parallel Guess', email, password: 'abc12345' }));
  const code = codeFor(email)!;
  const guesses = Array.from({ length: 30 }, (_, i) => String((Number(code) + i + 1) % 1_000_000).padStart(6, '0'));
  await Promise.all(guesses.map((g) => call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code: g }))));
  const pending = await db.PendingRegistration.findOne({ email }).lean();
  assert.ok(pending!.attempts <= 5, `attempts=${pending!.attempts}`);
  assert.equal(await db.User.countDocuments({ email }), 0);
});

test('a resend invalidates the previous code and respects the cooldown', async () => {
  const email = 'resend.case@gmail.com';
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Resend Case', email, password: 'abc12345' }));
  const first = codeFor(email)!;
  // Within the cooldown nothing new is sent.
  const quick = await call(sendRoute.POST, post('/api/auth/otp/send', { email }));
  assert.equal(quick.status, 200);
  assert.equal(codeFor(email), first);
  // After the cooldown a new code replaces the old one.
  await db.PendingRegistration.updateOne({ email }, { $set: { lastSentAt: new Date(Date.now() - 120_000) } });
  await call(sendRoute.POST, post('/api/auth/otp/send', { email }));
  const second = codeFor(email)!;
  assert.notEqual(second, first);
  const old = await call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code: first }));
  assert.equal(old.status, 400);
  const fresh = await call(verifyRoute.POST, post('/api/auth/otp/verify', { email, code: second }));
  assert.equal(fresh.status, 200);
});

test('code requests for unknown addresses answer exactly like real ones', async () => {
  const unknown = await call(sendRoute.POST, post('/api/auth/otp/send', { email: 'nobody-here@gmail.com' }));
  assert.equal(unknown.status, 200);
  assert.deepEqual(Object.keys(unknown.body).sort(), ['ok', 'resendAfter', 'sent']);
  const wrong = await call(verifyRoute.POST, post('/api/auth/otp/verify', { email: 'nobody-here@gmail.com', code: '123456' }));
  assert.equal(wrong.status, 400);
  assert.match(wrong.body.error!.message, /isn’t right/);
});

test('one mailbox cannot be flooded with codes', async () => {
  const email = 'flood.target@gmail.com';
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) statuses.push((await call(sendRoute.POST, post('/api/auth/otp/send', { email }))).status);
  assert.ok(statuses.includes(429), statuses.join(','));
});

// ---------- Content rules and sessions ----------

test('unverified and quarantined accounts cannot create content; new accounts have low daily caps', async () => {
  const unverified = await db.User.create({ name: 'Old Unverified', email: 'old.unverified@gmail.com', handle: 'old-unverified' });
  await assert.rejects(policy.assertCanCreate(String(unverified._id), 'thread', '203.0.113.1'), /Confirm your email/);

  const quarantined = await db.User.create({ name: 'Held Account', email: 'held@gmail.com', handle: 'held-account', emailVerified: new Date(), quarantinedAt: new Date() });
  await assert.rejects(policy.assertCanCreate(String(quarantined._id), 'reply', '203.0.113.1'), /suspended/);

  const fresh = await db.User.create({ name: 'Brand New', email: 'brand.new@gmail.com', handle: 'brand-new', emailVerified: new Date() });
  for (let i = 0; i < 3; i++) await policy.assertCanCreate(String(fresh._id), 'thread', '203.0.113.1');
  await assert.rejects(policy.assertCanCreate(String(fresh._id), 'thread', '203.0.113.1'), /lower daily limit/);

  const veteran = await db.User.create({ name: 'Veteran', email: 'veteran@gmail.com', handle: 'veteran', emailVerified: new Date(), createdAt: new Date(Date.now() - 30 * 86_400_000) });
  for (let i = 0; i < 5; i++) await policy.assertCanCreate(String(veteran._id), 'thread', '203.0.113.1');
});

test('revoking sessions, banning or quarantining ends existing sessions', async () => {
  const jwt = auth.authOptions.callbacks!.jwt! as (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  const u = await db.User.create({ name: 'Session Owner', email: 'session.owner@gmail.com', handle: 'session-owner', emailVerified: new Date() });
  const signedIn = Date.now() - 60_000;
  const token = { uid: String(u._id), sat: signedIn, checkedAt: 0, pwdAt: 0 };

  const live = await jwt({ token: { ...token } });
  assert.equal(live.uid, String(u._id));

  await db.User.updateOne({ _id: u._id }, { $set: { sessionsRevokedAt: new Date() } });
  assert.deepEqual(await jwt({ token: { ...token } }), {});
  // A session that signed in after the revocation is fine.
  assert.equal((await jwt({ token: { ...token, sat: Date.now() + 1000 } })).uid, String(u._id));

  await db.User.updateOne({ _id: u._id }, { $set: { sessionsRevokedAt: null, quarantinedAt: new Date() } });
  assert.deepEqual(await jwt({ token: { ...token } }), {});
  await db.User.updateOne({ _id: u._id }, { $set: { quarantinedAt: null, banned: true } });
  assert.deepEqual(await jwt({ token: { ...token } }), {});
});

test('security events never store codes, passwords or full IPs', async () => {
  await settle();
  const events = await db.SecurityEvent.find({}).lean();
  assert.ok(events.length > 0);
  const raw = JSON.stringify(events);
  assert.equal(/abc12345/.test(raw), false, 'no passwords');
  assert.equal(/198\.51\.100\.\d+"/.test(raw.replace(/198\.51\.100\.0\/24/g, '')), false, 'no full IPs');
  for (const e of events) if (e.emailMasked) assert.match(e.emailMasked, /\*/);
});

// ---------- Device signal (FingerprintJS) ----------

test('one browser rotating IPs still hits the per-device sign-up limit', async () => {
  const deviceId = 'a1B2c3D4e5F6g7H8i9J0';
  const statuses: number[] = [];
  for (let i = 0; i < 5; i++) {
    const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'Device Rotator', email: `rotator${i}@gmail.com`, password: 'abc12345', deviceId }));
    statuses.push(res.status);
  }
  assert.deepEqual(statuses.slice(0, 3), [200, 200, 200]);
  assert.equal(statuses[3], 429);
});

test('the device id is stored only as a keyed hash, and repeat devices raise the risk score', async () => {
  const deviceId = 'Zz9Yy8Xx7Ww6Vv5Uu4Tt';
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Same Device One', email: 'samedev1@gmail.com', password: 'abc12345', deviceId }));
  await call(registerRoute.POST, post('/api/auth/register', { name: 'Same Device Two', email: 'samedev2@gmail.com', password: 'abc12345', deviceId }));
  const second = await db.PendingRegistration.findOne({ email: 'samedev2@gmail.com' }).lean();
  assert.ok(second?.deviceHash && /^[a-f0-9]{64}$/.test(second.deviceHash));
  assert.notEqual(second!.deviceHash, deviceId);
  assert.ok(second!.riskReasons.includes('many_signups_same_device'), second!.riskReasons.join(','));
  assert.equal(JSON.stringify(await db.PendingRegistration.find({}).lean()).includes(deviceId), false);
  await settle();
  assert.equal(JSON.stringify(await db.SecurityEvent.find({}).lean()).includes(deviceId), false);
});

test('a blocked device cannot sign up, whatever IP or email it uses', async () => {
  const { hashDevice } = await import('./keys');
  const { invalidateBlockCache } = await import('./blocks');
  const deviceId = 'BlockedDevice0001xyz';
  await db.SecurityBlock.create({ kind: 'device', value: hashDevice(deviceId), label: 'test', reason: 'test', expiresAt: new Date(Date.now() + 3_600_000) });
  invalidateBlockCache();
  const res = await call(registerRoute.POST, post('/api/auth/register', { name: 'Blocked Device', email: 'blocked.device@gmail.com', password: 'abc12345', deviceId }));
  assert.equal(res.status, 403);
  // A malformed device id is ignored, not an error.
  const odd = await call(registerRoute.POST, post('/api/auth/register', { name: 'Odd Device', email: 'odd.device@gmail.com', password: 'abc12345', deviceId: '<script>' }));
  assert.equal(odd.status, 200);
});
