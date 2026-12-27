import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import http from 'node:http';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';

const cloudinaryRequests = [];
const avatarPublicId = 'plotvista_avatars/test-avatar';
const avatarUrl =
  'https://res.cloudinary.com/test-cloud/image/upload/v1/plotvista_avatars/test-avatar.png';
let cloudinaryUploadErrorStatus = 0;

const cloudinaryServer = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const body = Buffer.concat(chunks).toString('utf8');
  cloudinaryRequests.push({ path: req.url, body });

  if (req.url.endsWith('/destroy')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ result: 'ok' }));
    return;
  }

  if (!req.url.endsWith('/upload')) {
    res.writeHead(501, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Endpoint not modeled.' } }));
    return;
  }

  if (cloudinaryUploadErrorStatus) {
    res.writeHead(cloudinaryUploadErrorStatus, {
      'Content-Type': 'application/json',
    });
    res.end(
      JSON.stringify({
        error: {
          message: 'Simulated Cloudinary failure.',
          http_code: cloudinaryUploadErrorStatus,
        },
      }),
    );
    return;
  }

  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      public_id: avatarPublicId,
      version: 1,
      width: 512,
      height: 512,
      format: 'png',
      resource_type: 'image',
      created_at: '2026-01-01T00:00:00Z',
      bytes: 10,
      type: 'upload',
      url: avatarUrl.replace('https://', 'http://'),
      secure_url: avatarUrl,
    }),
  );
});

await new Promise((resolve) =>
  cloudinaryServer.listen(0, '127.0.0.1', resolve),
);

process.env.JWT_SECRET = 'avatar-upload-test-secret';
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-api-key';
process.env.CLOUDINARY_API_SECRET = 'test-api-secret';
process.env.CLOUDINARY_URL =
  `cloudinary://test-api-key:test-api-secret@test-cloud?upload_prefix=${encodeURIComponent(
    `http://127.0.0.1:${cloudinaryServer.address().port}`,
  )}`;

const [
  { default: userRoute },
  { default: User },
  { default: UserSession },
  { default: cloudinary },
  { AUTH_COOKIE_NAME },
] = await Promise.all([
  import('../routes/userRoutes.js'),
  import('../models/User.js'),
  import('../models/UserSession.js'),
  import('../config/cloudinary.js'),
  import('../utils/authCookie.js'),
]);

const originalFindOne = User.findOne;
const originalSessionFindOne = UserSession.findOne;
const originalCloudinaryConfig = { ...cloudinary.config() };

let appServer;
let appUrl;
let userRecord;
let sessionRecord;

const closeServer = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

const createUser = (overrides = {}) => ({
  _id: 'avatar-test-user',
  name: 'Test User',
  userName: 'avatar-test-user',
  email: 'avatar@example.test',
  role: 'buyer',
  isVerified: true,
  avatarUrl: null,
  avatarPublicId: null,
  save: async function () {
    this.saved = true;
  },
  ...overrides,
});

const makeRequest = async ({ file, authenticated = true } = {}) => {
  const form = new FormData();
  if (file) {
    form.append(
      'avatar',
      new Blob([file.contents || 'test image'], { type: file.type }),
      file.name,
    );
  }

  const headers = {};
  if (authenticated) {
    const token = jwt.sign(
      { id: userRecord._id, sid: sessionRecord._id },
      process.env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    headers.Cookie = `${AUTH_COOKIE_NAME}=${token}`;
  }

  return fetch(`${appUrl}/api/users/me/avatar`, {
    method: 'POST',
    headers,
    body: form,
  });
};

before(async () => {
  const app = express();
  app.use(cookieParser());
  app.use('/api/users', userRoute);
  appServer = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => appServer.once('listening', resolve));
  appUrl = `http://127.0.0.1:${appServer.address().port}`;
});

beforeEach(() => {
  cloudinaryRequests.length = 0;
  cloudinaryUploadErrorStatus = 0;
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
  UserSession.findOne = async () => sessionRecord;
});

after(async () => {
  User.findOne = originalFindOne;
  UserSession.findOne = originalSessionFindOne;
  cloudinary.config(originalCloudinaryConfig);
  await closeServer(appServer);
  await closeServer(cloudinaryServer);
});

test(
  'uploads an avatar, persists its Cloudinary URL, and removes the previous asset',
  async () => {
  userRecord.avatarPublicId = 'plotvista_avatars/old-avatar';

  const response = await makeRequest({
    file: { name: 'avatar.png', type: 'image/png' },
    },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, { avatarUrl });
  assert.equal(userRecord.avatarUrl, avatarUrl);
  assert.equal(userRecord.avatarPublicId, avatarPublicId);
  assert.equal(userRecord.saved, true);
  assert.equal(cloudinaryRequests.length, 2);
  assert.match(cloudinaryRequests[0].path, /\/image\/upload$/);
  assert.match(cloudinaryRequests[0].body, /name="file"/);
  assert.match(cloudinaryRequests[0].body, /name="api_key"/);
  assert.match(cloudinaryRequests[0].body, /plotvista_avatars/);
  assert.match(cloudinaryRequests[1].path, /\/image\/destroy$/);
  assert.match(cloudinaryRequests[1].body, /old-avatar/);
});

test('rejects missing and unsupported files without calling Cloudinary', async () => {
  const missingFileResponse = await makeRequest();
  assert.equal(missingFileResponse.status, 400);

  const invalidFileResponse = await makeRequest({
    file: { name: 'notes.txt', type: 'text/plain' },
  });
  assert.equal(invalidFileResponse.status, 400);
  assert.equal(cloudinaryRequests.length, 0);
});

test('rejects files larger than 5 MB', async () => {
  const response = await makeRequest({
    file: {
      name: 'large.png',
      type: 'image/png',
      contents: Buffer.alloc(5 * 1024 * 1024 + 1),
    },
  });

  assert.equal(response.status, 413);
  assert.equal(userRecord.saved, undefined);
  const uploadCount = cloudinaryRequests.filter(({ path }) =>
    path.endsWith('/upload'),
  ).length;
  const destroyCount = cloudinaryRequests.filter(({ path }) =>
    path.endsWith('/destroy'),
  ).length;
  assert.equal(uploadCount, destroyCount);
});

test('requires authentication before accepting an avatar upload', async () => {
  const response = await makeRequest({ authenticated: false });

  assert.equal(response.status, 401);
  assert.equal(cloudinaryRequests.length, 0);
});

test('reports when Cloudinary credentials are not configured', async () => {
  const configuredValues = { ...cloudinary.config() };
  cloudinary.config({ cloud_name: '', api_key: '', api_secret: '' });

  let response;
  try {
    response = await makeRequest({
      file: { name: 'avatar.png', type: 'image/png' },
    });
  } finally {
    cloudinary.config(configuredValues);
  }
  assert.equal(response.status, 503);
  assert.equal(cloudinaryRequests.length, 0);
});

test('returns a gateway error when Cloudinary rejects the upload', async () => {
  cloudinaryUploadErrorStatus = 500;

  const originalConsoleError = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args);

  let response;
  try {
    response = await makeRequest({
      file: { name: 'avatar.png', type: 'image/png' },
    });
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.status, 502);
  assert.equal(userRecord.saved, undefined);
  assert.equal(cloudinaryRequests.length, 1);
  assert.match(errors[0][0], /Cloudinary avatar upload failed/);
});

test('returns a bad request when Cloudinary rejects invalid image content', async () => {
  cloudinaryUploadErrorStatus = 400;

  const originalConsoleError = console.error;
  console.error = () => {};

  let response;
  try {
    response = await makeRequest({
      file: { name: 'spoofed.png', type: 'image/png' },
    });
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.status, 400);
  assert.equal(userRecord.saved, undefined);
});

test('removes a newly uploaded asset if saving the user fails', async () => {
  userRecord.save = async () => {
    throw new Error('test database failure');
  };

  const originalConsoleError = console.error;
  const errors = [];
  console.error = (...args) => errors.push(args);

  let response;
  try {
    response = await makeRequest({
      file: { name: 'avatar.png', type: 'image/png' },
    });
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.status, 500);
  assert.match(errors[0][0], /Failed to save avatar/);
  assert.equal(cloudinaryRequests.length, 2);
  assert.match(cloudinaryRequests[1].path, /\/image\/destroy$/);
  assert.match(cloudinaryRequests[1].body, /test-avatar/);
});
