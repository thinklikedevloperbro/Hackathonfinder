import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearGate, FREE_CLICKS, isExemptPath, isGateRequired, recordGateClick } from './loginGate';

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

test('the wall goes up on the third click and stays up', () => {
  const s = memoryStore();
  assert.equal(FREE_CLICKS, 3);
  assert.equal(recordGateClick(s), false);
  assert.equal(recordGateClick(s), false);
  assert.equal(recordGateClick(s), true);
  assert.equal(isGateRequired(s), true);
  // A reload or another page: still required, whatever is clicked.
  assert.equal(recordGateClick(s), true);
});

test('signing in clears the wall', () => {
  const s = memoryStore();
  for (let i = 0; i < 3; i++) recordGateClick(s);
  clearGate(s);
  assert.equal(isGateRequired(s), false);
  assert.equal(recordGateClick(s), false);
});

test('without storage, clicks are counted for the page view', () => {
  const mem = { n: 0 };
  assert.equal(recordGateClick(null, mem), false);
  assert.equal(recordGateClick(null, mem), false);
  assert.equal(recordGateClick(null, mem), true);
});

test('sign-in, recovery and legal pages stay open; content pages are gated', () => {
  for (const p of ['/login', '/signup', '/verify-email', '/forgot-password', '/reset-password/abc', '/privacy', '/terms', '/admin/security']) assert.equal(isExemptPath(p), true, p);
  for (const p of ['/', '/hackathons', '/hackathons/ai-summit', '/teams', '/community', '/loginx', '/u/rohit']) assert.equal(isExemptPath(p), false, p);
});
