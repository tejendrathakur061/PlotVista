import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import Property from '../models/Property.js';
import User from '../models/User.js';
import transporter from '../config/mailer.js';
import { runOnce } from '../jobs/reminderJob.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'reminder-test-secret';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const originalPropertyFind = Property.find;
const originalPropertyFindOneAndUpdate = Property.findOneAndUpdate;
const originalPropertyUpdateOne = Property.updateOne;
const originalUserFindById = User.findById;
const originalSendMail = transporter.sendMail;
const originalConsoleLog = console.log;

const DAY_MS = 24 * 60 * 60 * 1000;
const now = new Date('2026-12-07T00:00:00.000Z');

let store;
let emails;
let failSend;
let logs;

const sameDate = (left, right) =>
  left != null && right != null &&
  new Date(left).getTime() === new Date(right).getTime();

const listing = ({ id, stage = 'active', expiresAt, remindedFor = null }) => ({
  _id: id.repeat(24).slice(0, 24),
  sellerId: 'a'.repeat(24),
  stage,
  title: 'Coastal home',
  expires_at: expiresAt,
  reminderSentForExpiresAt: remindedFor,
});

beforeEach(() => {
  store = [];
  emails = [];
  failSend = false;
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
          property.expires_at > query.expires_at.$gt &&
          property.expires_at <= query.expires_at.$lte,
      ),
  });

  Property.findOneAndUpdate = async (query, update) => {
    const property = store.find(
      (item) =>
        item._id === query._id &&
        item.stage === query.stage &&
        sameDate(item.expires_at, query.expires_at) &&
        !sameDate(
          item.reminderSentForExpiresAt,
          query.reminderSentForExpiresAt.$ne,
        ),
    );
    if (!property) return null;
    Object.assign(property, update.$set);
    return property;
  };

  Property.updateOne = async (query, update) => {
    const property = store.find(
      (item) =>
        item._id === query._id &&
        sameDate(
          item.reminderSentForExpiresAt,
          query.reminderSentForExpiresAt,
        ),
    );
    if (property) Object.assign(property, update.$set);
    return { matchedCount: property ? 1 : 0 };
  };

  User.findById = () => ({
    select: async () => ({ name: 'Sam Seller', email: 'sam@example.test' }),
  });

  transporter.sendMail = async (message) => {
    emails.push(message);
    if (failSend) throw new Error('SMTP unavailable.');
    return { messageId: 'reminder-test' };
  };
});

afterEach(() => {
  Property.find = originalPropertyFind;
  Property.findOneAndUpdate = originalPropertyFindOneAndUpdate;
  Property.updateOne = originalPropertyUpdateOne;
  User.findById = originalUserFindById;
  transporter.sendMail = originalSendMail;
  console.log = originalConsoleLog;
});

test('AC14: one reminder is sent per expiry cycle', async () => {
  const expiresAt = new Date(now.getTime() + 3 * DAY_MS);
  store = [listing({ id: 'a', expiresAt })];

  const summary = await runOnce({ now });

  assert.deepEqual(summary, { sent: 1, skipped: 0, failed: 0 });
  assert.equal(emails.length, 1);
  assert.equal(
    emails[0].subject,
    'Your listing is about to expire — renew it?',
  );
  assert.equal(emails[0].to, 'sam@example.test');
  assert.match(emails[0].html, /\/listings\/[a-f0-9]{24}\/renew\?token=/);
  assert.match(emails[0].html, /Coastal home/);
  assert.equal(
    store[0].reminderSentForExpiresAt.getTime(),
    expiresAt.getTime(),
  );
  assert.match(logs.join('\n'), /\[reminderJob\] sent=1 skipped=0 failed=0/);
});

test('AC15: a second run does not resend within the same cycle', async () => {
  const expiresAt = new Date(now.getTime() + 3 * DAY_MS);
  store = [listing({ id: 'a', expiresAt })];

  const first = await runOnce({ now });
  const second = await runOnce({ now });

  assert.deepEqual(first, { sent: 1, skipped: 0, failed: 0 });
  assert.deepEqual(second, { sent: 0, skipped: 1, failed: 0 });
  assert.equal(emails.length, 1);
});

test('AC16: a failed send leaves the cycle unclaimed and retries next run', async () => {
  const expiresAt = new Date(now.getTime() + 2 * DAY_MS);
  store = [listing({ id: 'a', expiresAt })];

  failSend = true;
  const failed = await runOnce({ now });

  assert.deepEqual(failed, { sent: 0, skipped: 0, failed: 1 });
  assert.equal(store[0].reminderSentForExpiresAt, null);
  assert.equal(emails.length, 1);

  failSend = false;
  const retried = await runOnce({ now });

  assert.deepEqual(retried, { sent: 1, skipped: 0, failed: 0 });
  assert.equal(emails.length, 2);
  assert.equal(
    store[0].reminderSentForExpiresAt.getTime(),
    expiresAt.getTime(),
  );
});

test('only Active listings are reminded', async () => {
  const expiresAt = new Date(now.getTime() + 2 * DAY_MS);
  store = [
    listing({ id: 'a', stage: 'withdrawn', expiresAt }),
    listing({ id: 'b', stage: 'sold', expiresAt }),
    listing({ id: 'c', stage: 'rented', expiresAt }),
  ];

  const summary = await runOnce({ now });

  assert.deepEqual(summary, { sent: 0, skipped: 0, failed: 0 });
  assert.equal(emails.length, 0);
});

test('listings outside the reminder window are not reminded', async () => {
  store = [
    listing({ id: 'a', expiresAt: new Date(now.getTime() + 30 * DAY_MS) }),
    listing({ id: 'b', expiresAt: new Date(now.getTime() - DAY_MS) }),
  ];

  const summary = await runOnce({ now });

  assert.deepEqual(summary, { sent: 0, skipped: 0, failed: 0 });
  assert.equal(emails.length, 0);
});
