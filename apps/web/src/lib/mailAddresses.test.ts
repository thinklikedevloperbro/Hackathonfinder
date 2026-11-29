import test from 'node:test';
import assert from 'node:assert/strict';

import { fromAddress, replyToAddress } from './mailAddresses';

const KEYS = ['SMTP_USER', 'EMAIL_FROM', 'SMTP_FROM', 'REPLY_TO_EMAIL'] as const;

function withEnv(values: Partial<Record<(typeof KEYS)[number], string>>, run: () => void) {
  const previous = new Map(KEYS.map((key) => [key, process.env[key]]));
  for (const key of KEYS) {
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    run();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('all channels send from the authenticated SMTP mailbox', () => {
  withEnv({ SMTP_USER: 'hello@hackathonfinder.in' }, () => {
    assert.equal(fromAddress(), 'HackathonFinder <hello@hackathonfinder.in>');
    assert.equal(fromAddress('alerts'), 'HackathonFinder Alerts <hello@hackathonfinder.in>');
  });
});

test('SMTP_USER wins over a stale EMAIL_FROM, so no alias is needed', () => {
  withEnv(
    { SMTP_USER: 'hello@hackathonfinder.in', EMAIL_FROM: 'Something Else <noreply@example.com>' },
    () => {
      assert.equal(fromAddress(), 'HackathonFinder <hello@hackathonfinder.in>');
      assert.equal(fromAddress('alerts'), 'HackathonFinder Alerts <hello@hackathonfinder.in>');
    }
  );
});

test('without SMTP credentials the Resend fallback still uses one mailbox', () => {
  withEnv({ EMAIL_FROM: 'HackathonFinder <hello@hackathonfinder.in>' }, () => {
    assert.equal(fromAddress(), 'HackathonFinder <hello@hackathonfinder.in>');
    assert.equal(fromAddress('alerts'), 'HackathonFinder Alerts <hello@hackathonfinder.in>');
  });
  withEnv({}, () => {
    assert.equal(fromAddress(), 'HackathonFinder <hello@hackathonfinder.in>');
  });
});

test('replies go to the public hello@ inbox, with an optional override', () => {
  withEnv({}, () => assert.equal(replyToAddress(), 'hello@hackathonfinder.in'));
  withEnv({ REPLY_TO_EMAIL: 'support@hackathonfinder.in' }, () => {
    assert.equal(replyToAddress(), 'support@hackathonfinder.in');
  });
});
