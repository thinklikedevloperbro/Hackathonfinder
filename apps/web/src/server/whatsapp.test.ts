import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

import { firstLink, messagesIn, validSignature } from './whatsapp';

test('accepts only bodies signed with the app secret', () => {
  const body = '{"entry":[]}';
  const sig = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`;
  assert.equal(validSignature(body, sig, 'secret'), true);
  assert.equal(validSignature(body, sig, 'other'), false);
  assert.equal(validSignature(`${body} `, sig, 'secret'), false);
  assert.equal(validSignature(body, null, 'secret'), false);
  assert.equal(validSignature(body, 'sha256=short', 'secret'), false);
});

test('reads every message from a webhook payload and ignores status updates', () => {
  const payload = {
    entry: [
      { changes: [{ value: { messages: [{ id: 'a', from: '919800000000', type: 'text', text: { body: 'HackX 2026 https://unstop.com/hackathons/hackx' } }] } }] },
      { changes: [{ value: { statuses: [{ id: 's' }] } }] },
    ],
  };
  const msgs = messagesIn(payload);
  assert.equal(msgs.length, 1);
  assert.equal(firstLink(msgs[0].text!.body!), 'https://unstop.com/hackathons/hackx');
  assert.deepEqual(messagesIn(null), []);
  assert.deepEqual(messagesIn({ entry: 'bad' }), []);
});
