import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'profile-update-test-secret';

const [
  { default: userRoute },
  { default: User },
  { default: UserSession },
  { AUTH_COOKIE_NAME },
] = await Promise.all([
  import('../routes/userRoutes.js'),
  import('../models/User.js'),
  import('../models/UserSession.js'),
  import('../utils/authCookie.js'),
]);

const originalFindOne = User.findOne;
const originalFindOneAndUpdate = User.findOneAndUpdate;
const originalSessionFindOne = UserSession.findOne;
let appServer;
let appUrl;
let userRecord;
let sessionRecord;

const createUser = (overrides = {}) => ({
  _id: 'profile-test-user',
  name: 'Test User',
  userName: 'test-user',
  email: 'profile@example.test',
  role: 'buyer',
  isVerified: true,
  avatarUrl: null,
  preferences: undefined,
  save: async function () {
    this.saved = true;
  },
  ...overrides,
});

const requestProfile = async (body, authenticated = true) => {
  const headers = { 'Content-Type': 'application/json' };
  if (authenticated) {
    const token = jwt.sign(
      { id: userRecord._id, sid: sessionRecord._id },
      process.env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    headers.Cookie = `${AUTH_COOKIE_NAME}=${token}`;
  }

  return fetch(`${appUrl}/api/users/me/profile`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(body),
  });
};

const closeServer = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

before(async () => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/users', userRoute);
  appServer = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => appServer.once('listening', resolve));
  appUrl = `http://127.0.0.1:${appServer.address().port}`;
});

beforeEach(() => {
  userRecord = createUser();
  sessionRecord = {
    _id: '0123456789abcdef01234567',
    userId: userRecord._id,
    deviceName: 'Test browser',
    lastSeenAt: new Date(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
  };
  User.findOne = () => ({
    select: async () => userRecord,
  });
  User.findOneAndUpdate = async (filter, update) => {
    const cutoff = filter.$or[2].userNameChangedAt.$lte;
    if (
      userRecord._id !== filter._id ||
      (userRecord.userNameChangedAt &&
        new Date(userRecord.userNameChangedAt) > cutoff)
    ) {
      return null;
    }
    Object.assign(userRecord, update.$set);
    return userRecord;
  };
  UserSession.findOne = async () => sessionRecord;
});

after(async () => {
  User.findOne = originalFindOne;
  User.findOneAndUpdate = originalFindOneAndUpdate;
  UserSession.findOne = originalSessionFindOne;
  await closeServer(appServer);
});

test('updates buyer details and search preferences', async () => {
  const response = await requestProfile({
    name: 'Jamie Example',
    userName: 'jamie.example',
    preferences: {
      location: 'Malibu',
      minPrice: 500000,
      maxPrice: 2000000,
      minBeds: 3,
    },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(userRecord.name, 'Jamie Example');
  assert.equal(userRecord.userName, 'jamie.example');
  assert.deepEqual(userRecord.preferences, {
    location: 'Malibu',
    minPrice: 500000,
    maxPrice: 2000000,
    minBeds: 3,
  });
  assert.ok(userRecord.userNameChangedAt instanceof Date);
  assert.equal(body.user.email, 'profile@example.test');
});

test('does not allow email changes', async () => {
  const response = await requestProfile({ email: 'new@example.test' });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.match(body.message, /Only name, username/);
  assert.equal(userRecord.saved, undefined);
  assert.equal(userRecord.email, 'profile@example.test');
});

test('does not allow sellers to save buyer preferences', async () => {
  userRecord.role = 'seller';

  const response = await requestProfile({
    preferences: { location: 'Malibu' },
  });

  assert.equal(response.status, 403);
  assert.equal(userRecord.saved, undefined);
});

test('rejects invalid usernames and inconsistent budgets', async () => {
  const invalidUsernameResponse = await requestProfile({
    userName: 'x',
  });
  assert.equal(invalidUsernameResponse.status, 400);

  const invalidBudgetResponse = await requestProfile({
    preferences: { minPrice: 2000000, maxPrice: 1000000 },
  });
  assert.equal(invalidBudgetResponse.status, 400);
  assert.equal(userRecord.saved, undefined);
});

test('rejects username changes within the 14-day cooldown', async () => {
  userRecord.userNameChangedAt = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);

  const response = await requestProfile({ userName: 'new-username' });
  const body = await response.json();

  assert.equal(response.status, 429);
  assert.ok(response.headers.get('retry-after'));
  assert.equal(
    body.usernameChangeAvailableAt,
    new Date(
      userRecord.userNameChangedAt.getTime() + 14 * 24 * 60 * 60 * 1000,
    ).toISOString(),
  );
  assert.equal(userRecord.userName, 'test-user');
});

test('allows other profile updates during the username cooldown', async () => {
  userRecord.userNameChangedAt = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const response = await requestProfile({
    name: 'Updated Name',
    userName: 'test-user',
  });

  assert.equal(response.status, 200);
  assert.equal(userRecord.name, 'Updated Name');
  assert.equal(userRecord.userName, 'test-user');
});

test('allows a username change after 14 days', async () => {
  userRecord.userNameChangedAt = new Date(
    Date.now() - 14 * 24 * 60 * 60 * 1000 - 1000,
  );

  const response = await requestProfile({ userName: 'new-username' });

  assert.equal(response.status, 200);
  assert.equal(userRecord.userName, 'new-username');
  assert.ok(userRecord.userNameChangedAt > new Date(Date.now() - 1000));
});

test('returns conflict when a username is already in use', async () => {
  User.findOneAndUpdate = async () => {
    const error = new Error('Duplicate username');
    error.code = 11000;
    throw error;
  };

  const response = await requestProfile({ userName: 'taken-name' });
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.message, 'That username is already in use.');
});

test('requires authentication to update profile', async () => {
  const response = await requestProfile({ name: 'No Session' }, false);

  assert.equal(response.status, 401);
  assert.equal(userRecord.saved, undefined);
});
