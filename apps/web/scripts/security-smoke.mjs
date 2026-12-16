#!/usr/bin/env node
// Black-box security smoke test against a running build: unauthorized API access, forged
// sessions, CSRF, injection, disposable emails, rate limits and response headers.
//
//   pnpm build && pnpm --filter @hackathonfinder/web security:smoke
//     Starts its own isolated stack: an in-memory MongoDB and `next start` on port 3999.
//   BASE_URL=http://localhost:3000 node apps/web/scripts/security-smoke.mjs
//     Probes a server you already started. Only ever point it at a local or staging copy:
//     it creates pending sign-ups and trips rate limits.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, '..');
let base = process.env.BASE_URL;
let mongo;
let server;

async function startStack() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongo = await MongoMemoryServer.create();
  const port = 3999;
  base = `http://localhost:${port}`;
  server = spawn(process.execPath, [path.join(webDir, 'node_modules/next/dist/bin/next'), 'start', '-p', String(port)], {
    cwd: webDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      MONGODB_URI: mongo.getUri(),
      MONGODB_DB: 'hf-smoke',
      NEXTAUTH_SECRET: 'smoke-test-secret-not-for-production',
      NEXTAUTH_URL: base,
      SITE_URL: base,
      SMTP_USER: '',
      SMTP_PASS: '',
      RESEND_API_KEY: '',
      SECURITY_ALERTS: 'off',
      SCRAPE_SCHEDULER: 'off',
      JOB_SCHEDULER: 'off',
      CRON_SECRET: 'smoke-cron-secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', (d) => process.env.SMOKE_VERBOSE && process.stderr.write(d));
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('The server did not start.');
}

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push([true, name]);
  } catch (err) {
    results.push([false, `${name}: ${err.message}`]);
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

let ipSeq = 1;
async function req(method, p, { body, origin = 'same', ip, cookie, headers = {} } = {}) {
  const h = { 'x-real-ip': ip ?? `192.0.2.${ipSeq++ % 250}`, ...headers };
  if (body !== undefined) h['content-type'] = 'application/json';
  if (origin === 'same') h.origin = base;
  else if (origin) h.origin = origin;
  if (cookie) h.cookie = cookie;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
  let json = null;
  try {
    json = await res.json();
  } catch {
    // not JSON
  }
  return { status: res.status, json, headers: res.headers };
}

async function run() {
  if (!base) await startStack();
  console.log(`Probing ${base}\n`);

  await check('admin APIs refuse signed-out callers', async () => {
    for (const p of ['/api/admin/users', '/api/admin/security', '/api/admin/settings', '/api/admin/audit', '/api/admin/security?view=events']) {
      const r = await req('GET', p);
      expect(r.status === 401, `${p} → ${r.status}`);
    }
  });

  await check('admin writes refuse signed-out callers', async () => {
    const r1 = await req('POST', '/api/admin/security/blocks', { body: { kind: 'ip', value: '1.2.3.4', hours: 1 } });
    const r2 = await req('PATCH', '/api/admin/users/000000000000000000000000', { body: { role: 'admin' } });
    expect(r1.status === 401 && r2.status === 401, `${r1.status}, ${r2.status}`);
  });

  await check('a forged session cookie is not accepted', async () => {
    const cookie = 'next-auth.session-token=eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIn0.forged.forged.forged.forged';
    const r1 = await req('GET', '/api/admin/users', { cookie });
    const r2 = await req('POST', '/api/threads', { cookie, body: { title: 'Forged session title', body: 'x'.repeat(30), category: 'general' } });
    expect(r1.status === 401 && r2.status === 401, `${r1.status}, ${r2.status}`);
  });

  await check('user APIs refuse signed-out writes', async () => {
    const calls = [
      ['PATCH', '/api/me', { name: 'Hacker' }],
      ['POST', '/api/threads', { title: 'Spam thread title', body: 'x'.repeat(30), category: 'general' }],
      ['POST', '/api/votes', { targetType: 'thread', targetId: '000000000000000000000000' }],
      ['POST', '/api/messages/000000000000000000000000', { body: 'hi' }],
      ['POST', '/api/invites', { toHandle: 'someone', message: 'hi' }],
      ['POST', '/api/me/password', { current: 'a', next: 'b' }],
    ];
    for (const [m, p, b] of calls) {
      const r = await req(m, p, { body: b });
      expect(r.status === 401, `${m} ${p} → ${r.status}`);
    }
  });

  await check('cron endpoints need the secret', async () => {
    for (const p of ['/api/cron/reminders', '/api/cron/mail', '/api/cron/digest']) {
      const r = await req('GET', p, { headers: { authorization: 'Bearer wrong' } });
      expect(r.status === 401 || r.status === 403 || r.status === 404, `${p} → ${r.status}`);
    }
  });

  await check('cross-site POSTs are refused (CSRF)', async () => {
    const r1 = await req('POST', '/api/auth/register', { origin: 'https://evil.example', body: { name: 'Evil', email: 'evil@gmail.com', password: 'abc12345' } });
    const r2 = await req('POST', '/api/digest', { origin: 'https://evil.example', body: { email: 'victim@gmail.com' } });
    expect(r1.status === 403 && r2.status === 403, `${r1.status}, ${r2.status}`);
  });

  await check('disposable emails are refused at sign-up', async () => {
    const r = await req('POST', '/api/auth/register', { body: { name: 'QA Probe', email: 'qa@mailinator.com', password: 'abc12345' } });
    expect(r.status === 400, `→ ${r.status}`);
  });

  await check('template / HTML injection in names is refused', async () => {
    for (const name of ['{{7*7}}', '${7*7}', '<script>alert(1)</script>', '<%= 7*7 %>']) {
      const r = await req('POST', '/api/auth/register', { body: { name, email: `n${ipSeq}@gmail.com`, password: 'abc12345' } });
      expect(r.status === 400, `${name} → ${r.status}`);
    }
  });

  await check('a valid sign-up returns no code and creates no account yet', async () => {
    const r = await req('POST', '/api/auth/register', { body: { name: 'Smoke Student', email: 'smoke.student@gmail.com', password: 'abc12345' } });
    expect(r.status === 200, `→ ${r.status}`);
    expect(!/\b\d{6}\b/.test(JSON.stringify(r.json)), 'response contains a 6-digit number');
    const u = await req('GET', '/api/users/smoke-student');
    expect(u.status === 404, `profile exists before verification (${u.status})`);
  });

  await check('OTP guessing from one IP is rate limited', async () => {
    let limited = false;
    for (let i = 0; i < 25 && !limited; i++) {
      const r = await req('POST', '/api/auth/otp/verify', { ip: '203.0.113.50', body: { email: `guess${i}@gmail.com`, code: '123456' } });
      if (r.status === 429) limited = true;
    }
    expect(limited, 'never got 429');
  });

  await check('rotating X-Forwarded-For does not bypass the IP limit', async () => {
    let limited = false;
    for (let i = 0; i < 25 && !limited; i++) {
      const r = await req('POST', '/api/auth/otp/verify', {
        ip: '203.0.113.60',
        headers: { 'x-forwarded-for': `10.9.${i}.1` },
        body: { email: `xff${i}@gmail.com`, code: '123456' },
      });
      if (r.status === 429) limited = true;
    }
    expect(limited, 'never got 429');
  });

  await check('health check reveals nothing to the public', async () => {
    const r = await req('GET', '/api/health');
    expect(r.status === 200, `→ ${r.status}`);
    expect(JSON.stringify(Object.keys(r.json).sort()) === '["db","ok"]', JSON.stringify(r.json));
  });

  await check('security headers are set', async () => {
    const r = await fetch(`${base}/`);
    for (const h of ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'content-security-policy', 'permissions-policy']) {
      expect(r.headers.get(h), `missing ${h}`);
    }
    expect(!r.headers.get('x-powered-by'), 'x-powered-by present');
    const auth = await req('POST', '/api/auth/otp/send', { body: { email: 'h@gmail.com' } });
    expect((auth.headers.get('cache-control') ?? '').includes('no-store'), `auth cache-control: ${auth.headers.get('cache-control')}`);
  });

  await check('API errors do not leak stack traces', async () => {
    const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: '{not json' });
    const text = await r.text();
    expect(r.status === 400 && !/at \w+ \(|node_modules|\.ts:\d+/.test(text), `${r.status} ${text.slice(0, 120)}`);
  });

  const failed = results.filter(([ok]) => !ok);
  for (const [ok, name] of results) console.log(`${ok ? '✔' : '✖'} ${name}`);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exitCode = failed.length ? 1 : 0;
}

run()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    server?.kill('SIGTERM');
    await mongo?.stop();
  });
