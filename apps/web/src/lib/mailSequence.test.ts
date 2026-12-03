import test from 'node:test';
import assert from 'node:assert/strict';
import { istStartOfDay, MAIL_SEQUENCE, MAIL_SEQUENCE_LENGTH, scheduledAtForStep, stepById } from './mailSequence';

test('the onboarding sequence has the agreed cadence', () => {
  assert.equal(MAIL_SEQUENCE_LENGTH, 9);
  assert.deepEqual(
    MAIL_SEQUENCE.map((step) => step.dayOffset),
    [0, 1, 2, 3, 4, 5, 8, 11, 14]
  );
  assert.equal(MAIL_SEQUENCE[0].kind, 'welcome');
  assert.deepEqual(
    MAIL_SEQUENCE.slice(1, 6).map((step) => step.kind),
    ['daily', 'daily', 'daily', 'daily', 'daily']
  );
  assert.deepEqual(
    MAIL_SEQUENCE.slice(6).map((step) => step.kind),
    ['nurture', 'nurture', 'nurture']
  );
});

test('every onboarding mail has an id, a subject, useful copy and a safe action', () => {
  const ids = new Set<string>();
  for (const step of MAIL_SEQUENCE) {
    assert.match(step.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(step.id), `duplicate id: ${step.id}`);
    ids.add(step.id);
    assert.ok(step.subject.length > 5, `${step.id} subject is too short`);
    assert.ok(step.text.length > 80, `${step.id} text is too short`);
    assert.ok(step.text.includes('{{name}}'), `${step.id} does not greet the person`);
    if (step.action) {
      assert.ok(step.action.label.length > 2, `${step.id} action label is too short`);
      assert.ok(step.action.path.startsWith('/'), `${step.id} action path must be internal`);
    }
  }
});

test('the first mail is immediate and later mails land at 09:00 IST', () => {
  const startedAt = new Date('2026-12-03T03:30:00Z'); // 09:00 IST on 3 Dec
  assert.equal(scheduledAtForStep(0, startedAt)?.getTime(), startedAt.getTime());
  assert.equal(scheduledAtForStep(1, startedAt)?.toISOString(), '2026-12-04T03:30:00.000Z');
  assert.equal(scheduledAtForStep(6, startedAt)?.toISOString(), '2026-12-11T03:30:00.000Z');
  assert.equal(scheduledAtForStep(8, startedAt)?.toISOString(), '2026-12-17T03:30:00.000Z');
});

test('a late-evening sign-in still schedules the next mail for the following morning', () => {
  const startedAt = new Date('2026-12-03T20:00:00Z'); // 01:30 IST on 4 Dec
  assert.equal(istStartOfDay(startedAt).toISOString(), '2026-12-03T18:30:00.000Z'); // 4 Dec, 00:00 IST
  assert.equal(scheduledAtForStep(1, startedAt)?.toISOString(), '2026-12-05T03:30:00.000Z'); // 5 Dec, 09:00 IST
});

test('scheduledAtForStep returns null for an unknown step', () => {
  assert.equal(scheduledAtForStep(99, new Date()), null);
});

test('stepById returns the step with its index', () => {
  const step = stepById('picked-for-you');
  assert.equal(step?.index, 6);
  assert.equal(step?.dayOffset, 8);
  assert.equal(stepById('does-not-exist'), undefined);
});
