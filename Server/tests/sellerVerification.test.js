import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'seller-verification-test-secret';

const [
  { default: userRoute },
  { default: User },
  { default: UserSession },
  { default: SellerVerification },
  { AUTH_COOKIE_NAME },
] = await Promise.all([
  import('../routes/userRoutes.js'),
  import('../models/User.js'),
  import('../models/UserSession.js'),
  import('../models/SellerVerification.js'),
  import('../utils/authCookie.js'),
]);

const originalUserFindOne = User.findOne;
const originalSessionFindOne = UserSession.findOne;
const originalVerificationFindOne = SellerVerification.findOne;
let appServer;
let appUrl;
let userRecord;
let sessionRecord;
let verificationRecord;

const makeRequest = async (fields) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, value);
  }
  const token = jwt.sign(
    { id: userRecord._id, sid: sessionRecord._id },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return fetch(`${appUrl}/api/users/me/seller-verification`, {
    method: 'PATCH',
    headers: { Cookie: `${AUTH_COOKIE_NAME}=${token}` },
    body: form,
  });
};

const makeGetRequest = async () => {
  const token = jwt.sign(
    { id: userRecord._id, sid: sessionRecord._id },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return fetch(`${appUrl}/api/users/me/seller-verification`, {
    headers: { Cookie: `${AUTH_COOKIE_NAME}=${token}` },
  });
};

const closeServer = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

before(async () => {
  const app = express();
  app.use(cookieParser());
  app.use('/api/users', userRoute);
  appServer = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => appServer.once('listening', resolve));
  appUrl = `http://127.0.0.1:${appServer.address().port}`;
});

beforeEach(() => {
  userRecord = {
    _id: 'seller-verification-test-user',
    role: 'seller',
    isVerified: true,
    deleted: false,
  };
  sessionRecord = {
    _id: '0123456789abcdef01234567',
    userId: userRecord._id,
    lastSeenAt: new Date(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
  };
  verificationRecord = {
    userId: userRecord._id,
    license: 'OLD-LICENSE',
    agencyName: 'Old Agency',
    documentType: 'license',
    documentUrl: 'https://res.cloudinary.com/test/raw/upload/old-document.pdf',
    documentPublicId: 'old-document',
    documentResourceType: 'raw',
    uploadedAt: new Date('2026-01-01T00:00:00Z'),
    createdAt: new Date('2025-12-31T00:00:00Z'),
    isVerified: true,
    verifiedAt: new Date('2026-01-02T00:00:00Z'),
    status: 'rejected',
    rejectionReason: 'Document is expired.',
    reviewedAt: new Date('2026-01-03T00:00:00Z'),
    save: async function () {
      this.saved = true;
    },
  };

  User.findOne = () => ({ select: async () => userRecord });
  UserSession.findOne = async () => sessionRecord;
  SellerVerification.findOne = () => ({
    lean: async () => verificationRecord,
    then: (resolve, reject) =>
      Promise.resolve(verificationRecord).then(resolve, reject),
  });
});

after(async () => {
  User.findOne = originalUserFindOne;
  UserSession.findOne = originalSessionFindOne;
  SellerVerification.findOne = originalVerificationFindOne;
  await closeServer(appServer);
});

test('returns seller verification status and review details', async () => {
  const response = await makeGetRequest();
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.submitted, true);
  assert.equal(body.verification.status, 'rejected');
  assert.equal(body.verification.rejectionReason, 'Document is expired.');
  assert.equal(
    body.verification.submittedAt,
    verificationRecord.createdAt.toISOString(),
  );
  assert.equal(
    body.verification.reviewedAt,
    verificationRecord.reviewedAt.toISOString(),
  );
  assert.equal(body.verification.license, 'OLD-LICENSE');
  assert.equal(body.verification.agencyName, 'Old Agency');
  assert.equal(body.verification.documentType, 'license');
});

test('reports approved status for a verified record still marked pending', async () => {
  verificationRecord.status = 'pending';
  verificationRecord.rejectionReason = null;

  const response = await makeGetRequest();
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.verification.isVerified, true);
  assert.equal(body.verification.status, 'approved');
});

test('updates seller details without replacing the existing document', async () => {
  const response = await makeRequest({
    license: 'NEW-LICENSE',
    agencyName: 'New Agency',
    documentType: 'agency_registration',
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.verification.license, 'NEW-LICENSE');
  assert.equal(body.verification.agencyName, 'New Agency');
  assert.equal(body.verification.documentType, 'agency_registration');
  assert.equal(verificationRecord.documentPublicId, 'old-document');
  assert.equal(verificationRecord.documentUrl.endsWith('.pdf'), true);
  assert.equal(verificationRecord.isVerified, false);
  assert.equal(verificationRecord.verifiedAt, null);
  assert.equal(verificationRecord.saved, true);
});

test('rejects invalid seller verification details without saving', async () => {
  const response = await makeRequest({
    license: '',
    agencyName: 'New Agency',
    documentType: 'license',
  });

  assert.equal(response.status, 400);
  assert.equal(verificationRecord.license, 'OLD-LICENSE');
  assert.equal(verificationRecord.saved, undefined);
});

test('only seller accounts can edit seller verification', async () => {
  userRecord.role = 'buyer';
  const response = await makeRequest({
    license: 'NEW-LICENSE',
    agencyName: 'New Agency',
    documentType: 'license',
  });

  assert.equal(response.status, 403);
  assert.equal(verificationRecord.license, 'OLD-LICENSE');
  assert.equal(verificationRecord.saved, undefined);
});
