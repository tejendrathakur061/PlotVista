import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import Property from '../models/Property.js';
import PropertyTransition from '../models/PropertyTransition.js';
import { runOnce } from '../jobs/expiryJob.js';

const originalPropertyFind = Property.find;
const originalPropertyFindOneAndUpdate = Property.findOneAndUpdate;
const originalTransitionCreate = PropertyTransition.create;
const originalConsoleLog = console.log;

const now = new Date('2026-12-07T00:00:00.000Z');

let store;
let records;
let logs;

const listing = (id, stage, expiresAt) => ({
  _id: id.repeat(24).slice(0, 24),
  stage,
  expires_at: expiresAt,
});

beforeEach(() => {
  store = [];
  records = [];
  logs = [];

  console.log = (...args) => logs.push(args.join(' '));

  Property.find = (query) => ({
    limit() {
      return this;
    },
    lean: async () =>
      store.filter(
        (property) =>
          property.stage === query.stage &&
          property.expires_at < query.expires_at.$lt,
      ),
  });

  Property.findOneAndUpdate = async (query, update) => {
    const property = store.find(
      (item) =>
        item._id === query._id &&
        item.stage === query.stage &&
        item.expires_at < query.expires_at.$lt,
    );
    if (!property) return null;
    Object.assign(property, update.$set);
    return property;
  };

  PropertyTransition.create = async (record) => {
    records.push(record);
    return record;
  };
});

afterEach(() => {
  Property.find = originalPropertyFind;
  Property.findOneAndUpdate = originalPropertyFindOneAndUpdate;
  PropertyTransition.create = originalTransitionCreate;
  console.log = originalConsoleLog;
});

test('AC10: a run expires due active listings and records a system transition', async () => {
  store = [
    listing('a', 'active', new Date('2026-12-01T00:00:00.000Z')),
    listing('b', 'active', new Date('2026-11-01T00:00:00.000Z')),
    listing('c', 'active', new Date('2027-01-01T00:00:00.000Z')),
  ];

  const summary = await runOnce({ now });

  assert.deepEqual(summary, { flipped: 2, skipped: 0 });
  assert.deepEqual(
    store.map((property) => property.stage),
    ['expired', 'expired', 'active'],
  );
  assert.equal(records.length, 2);
  for (const record of records) {
    assert.deepEqual(
      { from: record.from, to: record.to, actor: record.actor },
      { from: 'active', to: 'expired', actor: 'system' },
    );
  }
  assert.match(logs.join('\n'), /\[expiryJob\] flipped=2 skipped=0/);
  assert.equal(
    store[0].expires_at.toISOString(),
    '2026-12-01T00:00:00.000Z',
    'the job must not recalculate expires_at',
  );
});

test('AC11: a second run is a no-op', async () => {
  store = [listing('a', 'active', new Date('2026-12-01T00:00:00.000Z'))];

  const first = await runOnce({ now });
  const second = await runOnce({ now });

  assert.deepEqual(first, { flipped: 1, skipped: 0 });
  assert.deepEqual(second, { flipped: 0, skipped: 0 });
  assert.equal(records.length, 1);
  assert.equal(store[0].stage, 'expired');
});

test('AC12: concurrent runs flip each listing exactly once', async () => {
  store = [
    listing('a', 'active', new Date('2026-12-01T00:00:00.000Z')),
    listing('b', 'active', new Date('2026-11-11T00:00:00.000Z')),
  ];

  const [first, second] = await Promise.all([
    runOnce({ now }),
    runOnce({ now }),
  ]);

  assert.equal(first.flipped + second.flipped, 2);
  assert.equal(first.skipped + second.skipped, 2);
  assert.equal(records.length, 2);
  assert.equal(
    store.filter((property) => property.stage === 'expired').length,
    2,
  );
});

test('AC13: non-due and already-expired listings are skipped untouched', async () => {
  const future = new Date('2027-06-01T00:00:00.000Z');
  const old = new Date('2025-01-01T00:00:00.000Z');
  store = [
    listing('c', 'active', future),
    listing('d', 'expired', old),
  ];

  const summary = await runOnce({ now });

  assert.deepEqual(summary, { flipped: 0, skipped: 0 });
  assert.equal(records.length, 0);
  assert.equal(store[0].stage, 'active');
  assert.equal(store[0].expires_at.getTime(), future.getTime());
  assert.equal(store[1].stage, 'expired');
});

test('a listing flipped by another run before the update is skipped without a record', async () => {
  store = [listing('a', 'active', new Date('2026-12-01T00:00:00.000Z'))];

  const originalFindOneAndUpdate = Property.findOneAndUpdate;
  // The conditional update lost the race: another run already expired it.
  Property.findOneAndUpdate = async () => null;

  const summary = await runOnce({ now });

  assert.deepEqual(summary, { flipped: 0, skipped: 1 });
  assert.equal(records.length, 0);
  Property.findOneAndUpdate = originalFindOneAndUpdate;
});
