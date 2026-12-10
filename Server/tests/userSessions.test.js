import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import { hashPassword } from '../models/User.js';
import User from '../models/User.js';
import UserSession from '../models/UserSession.js';
import authRoute from '../routes/authRoutes.js';
import userRoute from '../routes/userRoutes.js';
import { AUTH_COOKIE_NAME } from '../utils/authCookie.js';

process.env.JWT_SECRET = 'user-session-test-secret';

const originalUserFindOne = User.findOne;
const originalSessionFind = UserSession.find;
const originalSessionFindOne = UserSession.findOne;
const originalSessionCreate = UserSession.create;
const originalSessionUpdateOne = UserSession.updateOne;
const originalSessionUpdateMany = UserSession.updateMany;
const originalSessionSave = UserSession.prototype.save;
const currentSessionId = '111111111111111111111111';
const otherSessionId = '222222222222222222222222';
const thirdSessionId = '333333333333333333333333';
const legacySessionId = '444444444444444444444444';
const userId = 'aaaaaaaaaaaaaaaaaaaaaaaa';

let appServer;
let appUrl;
let userRecord;
let sessions;

const createSession = (id, overrides = {}) => ({
  _id: id,
  userId,
  deviceName: 'Chrome on Windows',
  createdAt: new Date(Date.now() - 60 * 60 * 1000),
  lastSeenAt: new Date(),
  expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  revokedAt: null,
  save: async function () {
    this.saved = true;
  },
  ...overrides,
});

const makeCookie = (sessionId = currentSessionId) => {
  const token = jwt.sign(
    { id: userId, sid: sessionId },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `${AUTH_COOKIE_NAME}=${token}`;
};

const makeRequest = (path, { method = 'GET', body, cookie } = {}) => {
  const headers = { Cookie: cookie || makeCookie() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${appUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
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
  app.use('/api/auth', authRoute);
  app.use('/api/users', userRoute);
  appServer = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => appServer.once('listening', resolve));
  appUrl = `http://127.0.0.1:${appServer.address().port}`;
});

beforeEach(() => {
  userRecord = {
    _id: userId,
    name: 'Session Test',
    userName: 'sessiontest',
    email: 'sessions@example.test',
    password: '',
    role: 'buyer',
    isVerified: true,
    deleted: false,
    avatarUrl: null,
  };
  sessions = [
    createSession(currentSessionId),
    createSession(otherSessionId, {
      deviceName: 'Firefox on macOS',
      lastSeenAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    }),
    createSession(thirdSessionId, {
      deviceName: 'Safari on iOS',
      lastSeenAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
    }),
  ];

  User.findOne = (query) => {
    if (query?.email) return Promise.resolve(userRecord);
    return { select: async () => userRecord };
  };
  UserSession.findOne = async (query) =>
    sessions.find(
      (session) =>
        session._id.toString() === query._id.toString() &&
        session.userId.toString() === query.userId.toString() &&
        session.revokedAt === null &&
        session.expiresAt > query.expiresAt.$gt,
    ) || null;
  UserSession.find = () => ({
    sort: () => ({
      lean: async () =>
        sessions
          .filter(
            (session) =>
              session.revokedAt === null && session.expiresAt > new Date(),
          )
          .sort((left, right) => right.lastSeenAt - left.lastSeenAt)
          .map(({ save, ...session }) => session),
    }),
  });
  UserSession.updateOne = async (query, update) => {
    const session = sessions.find(
      (candidate) =>
        candidate._id.toString() === query._id.toString() &&
        candidate.revokedAt === null,
    );
    if (!session) return { matchedCount: 0, modifiedCount: 0 };
    Object.assign(session, update.$set);
    return { matchedCount: 1, modifiedCount: 1 };
  };
  UserSession.updateMany = async (query, update) => {
    const matched = sessions.filter(
      (session) =>
        session.userId.toString() === query.userId.toString() &&
        session._id.toString() !== query._id.$ne.toString() &&
        session.revokedAt === null &&
        session.expiresAt > query.expiresAt.$gt,
    );
    matched.forEach((session) => Object.assign(session, update.$set));
    return { modifiedCount: matched.length };
  };
  UserSession.create = async (values) => {
    const session = createSession(legacySessionId, values);
    sessions.push(session);
    return session;
  };
  UserSession.prototype.save = async function () {
    const session = createSession(this._id.toString(), this.toObject());
    sessions.push(session);
    return this;
  };
});

after(async () => {
  User.findOne = originalUserFindOne;
  UserSession.find = originalSessionFind;
  UserSession.findOne = originalSessionFindOne;
  UserSession.create = originalSessionCreate;
  UserSession.updateOne = originalSessionUpdateOne;
  UserSession.updateMany = originalSessionUpdateMany;
  UserSession.prototype.save = originalSessionSave;
  await closeServer(appServer);
});

test('lists active sessions and marks the current device', async () => {
  const response = await makeRequest('/api/users/me/sessions');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.activeCount, 3);
  assert.equal(body.sessions.find((session) => session.isCurrent).id, currentSessionId);
  assert.equal(body.sessions[0].deviceName, 'Chrome on Windows');
});

test('an old session saved as Unknown device reads as Browser on this device', async () => {
  sessions[1].deviceName = 'Unknown device';
  sessions[2].deviceName = '';

  const response = await makeRequest('/api/users/me/sessions');
  const body = await response.json();
  const names = body.sessions.map((session) => session.deviceName);

  assert.equal(response.status, 200);
  assert.ok(names.includes('Browser on this device'));
  assert.ok(!names.includes('Unknown device'));
  assert.ok(!names.includes(''));
});

test('revokes a selected device without ending the current session', async () => {
  const response = await makeRequest(
    `/api/users/me/sessions/${otherSessionId}`,
    { method: 'DELETE' },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.currentSession, false);
  assert.ok(sessions.find((session) => session._id === otherSessionId).revokedAt);
  assert.equal(sessions.find((session) => session._id === currentSessionId).revokedAt, null);
});

test('revokes the current session and clears its cookie', async () => {
  const response = await makeRequest(
    `/api/users/me/sessions/${currentSessionId}`,
    { method: 'DELETE' },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.currentSession, true);
  assert.match(response.headers.get('set-cookie'), /authToken=;/);
  assert.ok(sessions.find((session) => session._id === currentSessionId).revokedAt);
});

test('can sign out all other devices while keeping the current session', async () => {
  const response = await makeRequest('/api/users/me/sessions/revoke-others', {
    method: 'POST',
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.revokedCount, 2);
  assert.equal(sessions.find((session) => session._id === currentSessionId).revokedAt, null);
});

test('rejects requests from a revoked session', async () => {
  sessions[0].revokedAt = new Date();
  const response = await makeRequest('/api/users/me/sessions');

  assert.equal(response.status, 401);
});

test('upgrades existing signed-in tokens into tracked sessions', async () => {
  const legacyToken = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  const response = await makeRequest('/api/users/me/sessions', {
    cookie: `${AUTH_COOKIE_NAME}=${legacyToken}`,
  });
  const upgradedCookie = response.headers.get('set-cookie');
  const upgradedToken = decodeURIComponent(
    upgradedCookie.match(/authToken=([^;]+)/)[1],
  );
  const payload = jwt.verify(upgradedToken, process.env.JWT_SECRET);

  assert.equal(response.status, 200);
  assert.equal(payload.sid, legacySessionId);
  assert.ok(sessions.find((session) => session._id === legacySessionId));
});

test('login creates a device session and logout revokes it', async () => {
  userRecord.password = await hashPassword('StrongPassword1!');

  const loginResponse = await fetch(`${appUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    },
    body: JSON.stringify({
      email: userRecord.email,
      password: 'StrongPassword1!',
    }),
  });
  const loginCookie = loginResponse.headers.get('set-cookie');
  const loginToken = decodeURIComponent(loginCookie.match(/authToken=([^;]+)/)[1]);
  const loginPayload = jwt.verify(loginToken, process.env.JWT_SECRET);
  const loginSession = sessions.find(
    (session) => session._id.toString() === loginPayload.sid,
  );

  assert.equal(loginResponse.status, 200);
  assert.ok(loginPayload.sid);
  assert.equal(loginSession.deviceName, 'Chrome on Windows');

  const logoutResponse = await makeRequest('/api/auth/logout', {
    method: 'POST',
    cookie: `${AUTH_COOKIE_NAME}=${loginToken}`,
  });
  assert.equal(logoutResponse.status, 200);
  assert.ok(loginSession.revokedAt);
});
