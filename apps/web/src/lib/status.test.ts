import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStatus } from '@hackathonfinder/shared';

// Registration closes on the 5th, the event runs to the 10th.
const h = {
  registrationDeadline: '2026-12-05T18:29:00.000Z',
  startDate: '2026-12-06T00:00:00.000Z',
  endDate: '2026-12-10T00:00:00.000Z',
};

test('after the deadline the event is not dropped: it is running until its end date', () => {
  assert.equal(computeStatus(h, new Date('2026-12-05T20:00:00Z')), 'registration-closed');
  assert.equal(computeStatus(h, new Date('2026-12-08T10:00:00Z')), 'in-progress');
});

test('an event ending on the 10th is still listed on the 11th and gone on the 12th (India time)', () => {
  assert.equal(computeStatus(h, new Date('2026-12-10T12:00:00Z')), 'in-progress');
  assert.equal(computeStatus(h, new Date('2026-12-11T12:00:00Z')), 'in-progress');
  assert.equal(computeStatus(h, new Date('2026-12-12T12:00:00Z')), 'completed');
});
