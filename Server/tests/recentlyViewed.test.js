import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeEntries, RECENTLY_VIEWED_LIMIT } from '../services/recentlyViewed.js';

const at = (minutes) => new Date(Date.UTC(2026, 0, 1, 12, minutes)).toISOString();

test('merge keeps one entry per listing and the later view time', () => {
  const merged = mergeEntries(
    [
      { id: 'a', viewedAt: at(1) },
      { id: 'b', viewedAt: at(5) },
    ],
    [
      { id: 'a', viewedAt: at(9) },
      { id: 'c', viewedAt: at(3) },
    ],
  );

  assert.deepEqual(
    merged.map((entry) => entry.id),
    ['a', 'b', 'c'],
  );
  assert.equal(merged[0].viewedAt.toISOString(), at(9));
  assert.equal(merged.length, 3);
});

test('merge drops the oldest entries beyond the cap', () => {
  const base = Array.from({ length: 12 }, (_, index) => ({
    id: `id-${index}`,
    viewedAt: at(index),
  }));

  const merged = mergeEntries(base, [{ id: 'brand-new', viewedAt: at(30) }]);

  assert.equal(merged.length, RECENTLY_VIEWED_LIMIT);
  assert.equal(merged[0].id, 'brand-new');
  assert.ok(!merged.some((entry) => entry.id === 'id-0'));
  assert.ok(!merged.some((entry) => entry.id === 'id-2'));
});

test('merge ignores entries without an id', () => {
  const merged = mergeEntries([], [{ viewedAt: at(1) }, { id: '', viewedAt: at(2) }]);
  assert.deepEqual(merged, []);
});

test('merge accepts an empty local list', () => {
  const merged = mergeEntries([{ id: 'kept', viewedAt: at(4) }], []);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'kept');
});
