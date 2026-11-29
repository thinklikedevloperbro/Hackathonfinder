import test from 'node:test';
import assert from 'node:assert/strict';

import { fromAddress, replyToAddress } from './mailAddresses';

const KEYS = ['EMAIL_FROM', 'SMTP_FROM', 'ALERTS_EMAIL_FROM', 'REPLY_TO_EMAIL'] as const;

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

test('transactional mail comes from noreply@ by default', () => {
  withEnv({}, () => assert.equal(fromAddress(), 'HackathonFinder <noreply@hackathonfinder.in>'));
});

test('daily alerts come from alerts@ by default', () => {
  withEnv({}, () => assert.equal(fromAddress('alerts'), 'HackathonFinder Alerts <alerts@hackathonfinder.in>'));
});

test('a stale public From address is replaced by noreply@', () => {
  withEnv({ EMAIL_FROM: 'HackathonFinder <hello@hackathonfinder.in>' }, () => {
    assert.equal(fromAddress(), 'HackathonFinder <noreply@hackathonfinder.in>');
  });
  withEnv({ SMTP_FROM: 'hello@hackathonfinder.in' }, () => {
    assert.equal(fromAddress(), 'HackathonFinder <noreply@hackathonfinder.in>');
  });
});

test('configured addresses override the defaults', () => {
  withEnv(
    { EMAIL_FROM: 'HF Mail <noreply@hackathonfinder.in>', ALERTS_EMAIL_FROM: 'HF Alerts <alerts@hackathonfinder.in>' },
    () => {
      assert.equal(fromAddress(), 'HF Mail <noreply@hackathonfinder.in>');
      assert.equal(fromAddress('alerts'), 'HF Alerts <alerts@hackathonfinder.in>');
    }
  );
});

test('replies go to the public hello@ inbox', () => {
  withEnv({}, () => assert.equal(replyToAddress(), 'hello@hackathonfinder.in'));
  withEnv({ REPLY_TO_EMAIL: 'support@hackathonfinder.in' }, () => {
    assert.equal(replyToAddress(), 'support@hackathonfinder.in');
  });
});
