import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldAlert, stale, near } from './rules.mjs';

const bad = [{ name: 'data', ok: false }], good = [{ name: 'data', ok: true }];

test('alert once: on the second failed round in a row, before an incident is open', () => {
  assert.equal(shouldAlert(good, { checks: good, open_incident: null }), false);
  assert.equal(shouldAlert(bad, { checks: good, open_incident: null }), false, 'first failure');
  assert.equal(shouldAlert(bad, { checks: bad, open_incident: null }), true, 'second failure');
  assert.equal(shouldAlert(bad, { checks: bad, open_incident: { start: 'x' } }), false, 'already told');
  assert.equal(shouldAlert(bad, null), true, 'the status itself is unreadable');
  assert.equal(shouldAlert(good, null), false);
});

test('stale: a latest month more than 4 months behind, or no catalog', () => {
  const now = new Date('2027-01-10T00:00:00Z');
  assert.equal(stale([{ code: 'JP', latest_month: '2026-09' }], now), false);
  assert.equal(stale([{ code: 'JP', latest_month: '2026-11' }, { code: 'EU', latest_month: '2026-08' }], now), true);
  assert.equal(stale([], now), true);
});

test('near: within 5% of the recorded value', () => {
  assert.equal(near(104, 100), true);
  assert.equal(near(94, 100), false);
  assert.equal(near(undefined, 100), false);
});
