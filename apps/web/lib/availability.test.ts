import test from 'node:test';
import assert from 'node:assert/strict';
import {
  doesRangeOverlapBlocked,
  isDateBlocked,
  parsePgDateRange,
} from './availability';

test('parsePgDateRange parses Postgres daterange strings cleanly', () => {
  assert.deepEqual(parsePgDateRange('[2026-12-10,2026-12-15)'), {
    start: '2026-12-10',
    end: '2026-12-15',
  });
  assert.equal(parsePgDateRange('[2026-12-15,2026-12-10)'), null);
  assert.equal(parsePgDateRange(null), null);
});

test('isDateBlocked and doesRangeOverlapBlocked prevent double-booking', () => {
  const blocked = [{ start: '2026-12-10', end: '2026-12-15' }];

  assert.equal(isDateBlocked('2026-12-09', blocked), false);
  assert.equal(isDateBlocked('2026-12-10', blocked), true);
  assert.equal(isDateBlocked('2026-12-14', blocked), true);
  assert.equal(isDateBlocked('2026-12-15', blocked), false);

  // Overlapping ranges are rejected
  assert.equal(doesRangeOverlapBlocked('2026-12-08', '2026-12-12', blocked), true);
  assert.equal(doesRangeOverlapBlocked('2026-12-08', '2026-12-18', blocked), true);
  assert.equal(doesRangeOverlapBlocked('2026-12-12', '2026-12-14', blocked), true);

  // Adjacent non-overlapping ranges are allowed
  assert.equal(doesRangeOverlapBlocked('2026-12-07', '2026-12-10', blocked), false);
  assert.equal(doesRangeOverlapBlocked('2026-12-15', '2026-12-18', blocked), false);
});
