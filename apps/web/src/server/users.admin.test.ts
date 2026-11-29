import test from 'node:test';
import assert from 'node:assert/strict';

import { grantsAdminAccess, isAdminAccessEmail, normalizeAdminEmails } from '../lib/adminAccess';

const ADMINS = ['rohit@hackathonfinder.in', 'yash@hackathonfinder.in', 'suresh@hackathonfinder.in'];

test('all three founder/team domain emails are admins by default', () => {
  const previous = process.env.ADMIN_EMAILS;
  process.env.ADMIN_EMAILS = '';

  try {
    for (const email of ADMINS) {
      assert.ok(normalizeAdminEmails(process.env.ADMIN_EMAILS).includes(email));
      assert.equal(isAdminAccessEmail(email), true);
    }
    assert.equal(isAdminAccessEmail('someone@example.com'), false);
    // The old personal Gmail addresses no longer grant access.
    assert.equal(isAdminAccessEmail('rjdhav67@gmail.com'), false);
    assert.equal(isAdminAccessEmail('hackathonfinder94@gmail.com'), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = previous;
  }
});

test('an admin email grants admin only after it is verified', () => {
  for (const email of ADMINS) {
    assert.equal(grantsAdminAccess({ email, emailVerified: null }), false);
    assert.equal(grantsAdminAccess({ email: email.toUpperCase(), emailVerified: new Date() }), true);
  }
  assert.equal(grantsAdminAccess({ email: 'someone@example.com', emailVerified: new Date() }), false);
  assert.equal(grantsAdminAccess(null), false);
});

test('ADMIN_EMAILS from the environment are trimmed, lowercased and deduplicated', () => {
  const emails = normalizeAdminEmails(' A@x.in, ROHIT@hackathonfinder.in ,,a@x.in');
  assert.deepEqual(emails.slice(0, 2), ['a@x.in', 'rohit@hackathonfinder.in']);
  assert.equal(emails.filter((e) => e === 'a@x.in').length, 1);
  assert.equal(emails.filter((e) => e === 'rohit@hackathonfinder.in').length, 1);
});
