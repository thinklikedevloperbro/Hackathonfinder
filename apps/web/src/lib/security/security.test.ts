import test from 'node:test';
import assert from 'node:assert/strict';

import { assessAccount, isConfirmedAbusive } from './assess';
import { canonicalEmail, isDisposableEmail, isPlainEmail, maskEmail, normalizeEmail } from './email';
import { cleanText, countLinks, detectThreats, isSafeHttpUrl, nameProblem } from './input';
import { ipPrefix, parseIp, resolveClientIp } from './ip';
import { HIGH_RISK, registrationRisk } from './risk';
import { personalize } from '../mailTemplates';

const headers = (h: Record<string, string>) => (name: string) => h[name.toLowerCase()] ?? null;

// ---------- Email policy ----------

test('disposable providers from the incident are blocked, including subdomains', () => {
  for (const email of ['bot@guerrillamailblock.com', 'x@mailinator.com', 'a@sharklasers.com', 'b@yopmail.com', 'c@sub.mailinator.com', 'd@10minutemail.com']) {
    assert.equal(isDisposableEmail(email), true, email);
  }
});

test('real providers and college domains are never treated as disposable', () => {
  for (const email of ['ananya@gmail.com', 'r@outlook.com', 's@yahoo.com', 'student@iitb.ac.in', 'me@hackathonfinder.in', 'x@icloud.com', 'y@proton.me']) {
    assert.equal(isDisposableEmail(email), false, email);
  }
});

test('DISPOSABLE_EMAIL_ALLOWLIST and DISPOSABLE_EMAIL_BLOCKLIST adjust the list', () => {
  const allow = process.env.DISPOSABLE_EMAIL_ALLOWLIST;
  const block = process.env.DISPOSABLE_EMAIL_BLOCKLIST;
  try {
    process.env.DISPOSABLE_EMAIL_ALLOWLIST = 'mailinator.com';
    process.env.DISPOSABLE_EMAIL_BLOCKLIST = 'spam-college.example';
    assert.equal(isDisposableEmail('qa@mailinator.com'), false);
    assert.equal(isDisposableEmail('x@spam-college.example'), true);
  } finally {
    process.env.DISPOSABLE_EMAIL_ALLOWLIST = allow ?? '';
    process.env.DISPOSABLE_EMAIL_BLOCKLIST = block ?? '';
  }
});

test('emails are normalised and one mailbox has one canonical form', () => {
  assert.equal(normalizeEmail('  Ana.S@GMAIL.com '), 'ana.s@gmail.com');
  assert.equal(normalizeEmail('ａｎａ＠gmail.com'), 'ana@gmail.com'); // full-width characters
  assert.equal(canonicalEmail('Ana.S+hf@googlemail.com'), 'anas@gmail.com');
  assert.equal(canonicalEmail('a.n.a.s@gmail.com'), canonicalEmail('anas+probe@gmail.com'));
  assert.equal(canonicalEmail('first.last@iitb.ac.in'), 'first.last@iitb.ac.in'); // dots matter elsewhere
});

test('odd and injection-shaped addresses are refused', () => {
  for (const email of ['"a b"@x.com', 'a@[127.0.0.1]', '{{7*7}}@x.com', '${x}@x.com', 'a..b@x.com', 'a@x', 'a b@x.com', `${'a'.repeat(65)}@x.com`, 'a@x.com\r\nBcc: v@y.com']) {
    assert.equal(normalizeEmail(email), '', email);
  }
  assert.equal(isPlainEmail('o.brien+hf@college.edu.in'), true);
});

test('masked emails keep the domain and hide the mailbox', () => {
  assert.equal(maskEmail('rohit@gmail.com'), 'r***t@gmail.com');
  assert.equal(maskEmail('ab@x.com'), 'a*@x.com');
});

// ---------- Input checks ----------

test('template injection payloads are detected', () => {
  for (const payload of ['{{7*7}}', '${7*7}', '<%= 7*7 %>', '{% debug %}', '#{7*7}', '[[${7*7}]]', '{{constructor.constructor("alert(1)")()}}', '*{7*7}', 'HF {{', '%7B%7B7*7%7D%7D']) {
    assert.ok(detectThreats(payload).includes('template_syntax'), payload);
  }
});

test('HTML and script injection payloads are detected, including encoded forms', () => {
  const cases: [string, string][] = [
    ['<script>alert(1)</script>', 'html_tag'],
    ['<img src=x onerror=alert(1)>', 'html_tag'],
    ['<svg/onload=alert(1)>', 'html_tag'],
    ['&lt;script&gt;alert(1)&lt;/script&gt;', 'html_tag'],
    ['%3Cscript%3Ealert(1)%3C/script%3E', 'html_tag'],
    ['\\u003cscript\\u003e', 'html_tag'],
    ['javascript:alert(1)', 'script_url'],
    ['x" onmouseover="alert(1)', 'event_handler'],
    ['{"$gt": ""}', 'nosql_operator'],
  ];
  for (const [payload, threat] of cases) assert.ok(detectThreats(payload).includes(threat as never), `${payload} → ${threat}`);
});

test('ordinary text is not flagged', () => {
  for (const text of ['Ananya Sharma', 'Looking for a React + Node teammate for SIH 2026!', 'I scored 5 > 3 in round 2', 'Prize: ₹50,000', 'Email me at a@b.com', 'C++ and C# devs welcome', 'GDG on Campus — Pune']) {
    assert.deepEqual(detectThreats(text), [], text);
  }
});

test('names: real names pass, markup and template syntax are refused', () => {
  for (const name of ['Ananya Sharma', "D'Souza", 'José Álvarez', 'राहुल पाटील', 'Ng Wei-Ling', 'Dr. A. Kumar']) assert.equal(nameProblem(name), null, name);
  for (const name of ['{{7*7}}', '${7*7}', '<b>Rohit</b>', 'Rohit<script>', 'javascript:alert(1)', 'https://evil.example/claim', '<%= 7*7 %>', '12345', 'a']) {
    assert.notEqual(nameProblem(name), null, name);
  }
});

test('cleanText removes invisible and direction-changing characters', () => {
  assert.equal(cleanText('Ro​hit‮  Jadhav\u0000'), 'Rohit Jadhav');
  assert.equal(cleanText('line one\r\n\r\n\r\n\r\n\r\nline two', { multiline: true }), 'line one\n\n\nline two');
});

test('only safe http(s) links are accepted, optionally on one host', () => {
  assert.equal(isSafeHttpUrl('https://github.com/rohit'), true);
  assert.equal(isSafeHttpUrl('https://github.com/rohit', { hosts: ['github.com'] }), true);
  assert.equal(isSafeHttpUrl('https://www.linkedin.com/in/x', { hosts: ['linkedin.com'] }), true);
  for (const bad of ['javascript:alert(1)', 'data:text/html,<script>', 'https://user:pass@github.com', 'http://localhost', 'ftp://x.com/a']) assert.equal(isSafeHttpUrl(bad), false, bad);
  assert.equal(isSafeHttpUrl('https://github.com.evil.example/x', { hosts: ['github.com'] }), false);
  assert.equal(isSafeHttpUrl('https://evilgithub.com/x', { hosts: ['github.com'] }), false);
});

test('links are counted for spam limits', () => {
  assert.equal(countLinks('see https://a.com and http://b.org and www.c.net'), 3);
  assert.equal(countLinks('no links here'), 0);
});

// ---------- Client IP ----------

test('a forged left-most X-Forwarded-For entry is never trusted', () => {
  const ip = resolveClientIp(headers({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9' }));
  assert.equal(ip, '203.0.113.9');
  assert.equal(resolveClientIp(headers({ 'x-forwarded-for': '9.9.9.9, 1.1.1.1, 198.51.100.4' }), { header: 'x-forwarded-for', proxies: 1 }), '198.51.100.4');
  assert.equal(resolveClientIp(headers({ 'x-forwarded-for': '9.9.9.9, 198.51.100.4, 10.0.0.2' }), { header: 'x-forwarded-for', proxies: 2 }), '198.51.100.4');
});

test('the configured proxy header wins and junk values are ignored', () => {
  assert.equal(resolveClientIp(headers({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1' })), '203.0.113.7');
  assert.equal(resolveClientIp(headers({ 'cf-connecting-ip': '2001:db8::1', 'x-real-ip': '6.6.6.6' }), { header: 'cf-connecting-ip' }), '2001:db8::1');
  assert.equal(resolveClientIp(headers({ 'x-real-ip': '<script>' }), { header: 'x-real-ip' }), 'unknown');
  assert.equal(parseIp('::ffff:198.51.100.2'), '198.51.100.2');
  assert.equal(parseIp('999.1.1.1'), '');
  assert.equal(ipPrefix('203.0.113.77'), '203.0.113.0/24');
  assert.equal(ipPrefix('2001:db8:abcd:12::1'), '2001:db8:abcd::/48');
});

// ---------- Risk scoring and the incident accounts ----------

test('every account name from the incident is recognised, with or without a disposable inbox', () => {
  const names = ['HF943 B', 'HFTpl', 'HFAlpha', 'OTP Probe', 'QA Probe', 'HFMARK7f3a'];
  for (const name of names) {
    const report = assessAccount({ name, email: 'probe@guerrillamailblock.com' });
    assert.equal(report.incidentName, true, name);
    assert.equal(report.disposable, true, name);
    assert.equal(isConfirmedAbusive(report), true, name);
    assert.ok(registrationRisk({ name, email: 'x@gmail.com', userAgent: 'Mozilla/5.0' }).score > 0, `${name} has some sign-up risk`);
  }
});

test('ordinary students are not flagged as abusive', () => {
  for (const [name, email] of [
    ['Ananya Sharma', 'ananya.sharma@gmail.com'],
    ['Rahul Patil', 'rahul@coep.ac.in'],
    ['QA Lead Priya', 'priya@infosys.com'],
  ]) {
    const report = assessAccount({ name, email });
    assert.equal(isConfirmedAbusive(report), false, name);
    assert.ok(report.score < 50, `${name}: ${report.score} ${report.reasons}`);
  }
});

test('scripted sign-ups and bursts from one IP score as high risk', () => {
  const scripted = registrationRisk({ name: 'OTP Probe', email: 'probe1@gmail.com', userAgent: 'python-requests/2.31', recentFromIp: 6 });
  assert.ok(scripted.score >= HIGH_RISK, String(scripted.score));
  assert.ok(scripted.reasons.includes('automation_user_agent'));
  assert.ok(scripted.reasons.includes('many_signups_same_ip'));
});

// ---------- Email templates ----------

test('a name can never inject placeholders into an email', () => {
  const body = 'Hi {{name}}, your profile is {{handle}}. {{hackathons}}';
  assert.equal(personalize(body, { name: '{{hackathons}}', handle: 'ana' }), 'Hi ana, your profile is @ana. {{hackathons}}');
  assert.equal(personalize(body, { name: '{{handle}}', handle: 'ana' }), 'Hi ana, your profile is @ana. {{hackathons}}');
  assert.equal(personalize('Hi {{name}}', { name: 'https://evil.example/claim', handle: 'ana' }), 'Hi ana');
  assert.equal(personalize('Hi {{name}}', { name: '<img src=x onerror=alert(1)>', handle: 'ana' }), 'Hi ana');
  assert.equal(personalize('Hi {{name}}', { name: 'Ananya Sharma', handle: 'ana' }), 'Hi Ananya');
});

test('many sign-ups from one device, or none sending a device signal, add risk', () => {
  const repeat = registrationRisk({ name: 'Ananya Sharma', email: 'a@gmail.com', userAgent: 'Mozilla/5.0', recentFromDevice: 4, hasDevice: true });
  assert.ok(repeat.reasons.includes('many_signups_same_device'));
  assert.ok(repeat.score >= 45);
  const single = registrationRisk({ name: 'Ananya Sharma', email: 'a@gmail.com', userAgent: 'Mozilla/5.0', recentFromDevice: 1, hasDevice: true });
  assert.equal(single.score, 0);
  const missing = registrationRisk({ name: 'Ananya Sharma', email: 'a@gmail.com', userAgent: 'Mozilla/5.0', hasDevice: false });
  assert.deepEqual(missing.reasons, ['no_device_signal']);
  assert.ok(missing.score < HIGH_RISK);
});
