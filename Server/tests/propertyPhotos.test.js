import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import http from 'node:http';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import sharp from 'sharp';

const cloudinaryRequests = [];
let cloudinaryUploadCount = 0;
let failCloudinaryUploadAt = 0;
let cloudinaryServer;
let appServer;
let appUrl;
let userRecord;
let sessionRecord;
let properties;

cloudinaryServer = http.createServer(async (req, res) => {
  for await (const _chunk of req) {
    // Drain Cloudinary's upload stream request body.
  }
  cloudinaryRequests.push({ method: req.method, url: req.url });

  if (req.url.endsWith('/destroy')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ result: 'ok' }));
    return;
  }

  cloudinaryUploadCount += 1;
  if (cloudinaryUploadCount === failCloudinaryUploadAt) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { message: 'Simulated upload failure.' } }));
    return;
  }

  const publicId = `plotvista/photos/variant-${cloudinaryUploadCount}`;
  const secureUrl =
    `https://res.cloudinary.com/test-cloud/image/upload/v1/${publicId}.jpg`;
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      public_id: publicId,
      version: 1,
      width: 800,
      height: 600,
      format: 'jpg',
      resource_type: 'image',
      url: secureUrl.replace('https://', 'http://'),
      secure_url: secureUrl,
    }),
  );
});

await new Promise((resolve) =>
  cloudinaryServer.listen(0, '127.0.0.1', resolve),
);

process.env.JWT_SECRET = 'property-photos-test-secret';
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-api-key';
process.env.CLOUDINARY_API_SECRET = 'test-api-secret';
process.env.CLOUDINARY_URL =
  `cloudinary://test-api-key:test-api-secret@test-cloud?upload_prefix=${encodeURIComponent(
    `http://127.0.0.1:${cloudinaryServer.address().port}`,
  )}`;

const [
  { default: propertyRoute },
  { default: Property },
  { default: User },
  { default: UserSession },
  { default: cloudinary },
  { AUTH_COOKIE_NAME },
  { createPropertyPhotoVariants },
] = await Promise.all([
  import('../routes/propertyRoutes.js'),
  import('../models/Property.js'),
  import('../models/User.js'),
  import('../models/UserSession.js'),
  import('../config/cloudinary.js'),
  import('../utils/authCookie.js'),
  import('../services/propertyPhotoSharp.js'),
]);

const originalPropertyFindOne = Property.findOne;
const originalUserFindOne = User.findOne;
const originalSessionFindOne = UserSession.findOne;
const originalCloudinaryConfig = { ...cloudinary.config() };
const sellerId = '0123456789abcdef01234567';
const listingId = 'abcdefabcdefabcdefabcdef';
const photoOneId = '111111111111111111111111';
const photoTwoId = '222222222222222222222222';

const makeProperty = (overrides = {}) => ({
  _id: listingId,
  sellerId,
  stage: 'draft',
  title: 'Test listing',
  description: 'Photo test listing',
  propertyType: 'house',
  listingType: 'sale',
  agentName: 'Test agent',
  price: 1000,
  location: 'Test location',
  photos: [],
  images: [],
  submittedAt: null,
  approvedAt: null,
  approvedBy: null,
  rejectionReason: null,
  expiresAt: null,
  save: async function () {
    this.saved = true;
  },
  ...overrides,
});

const request = async (method, path, body) => {
  const token = jwt.sign(
    { id: userRecord._id, sid: sessionRecord._id },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  const headers = { Cookie: `${AUTH_COOKIE_NAME}=${token}` };
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  return fetch(`${appUrl}/api/properties${path}`, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
};

const makePhotoUpload = async (size = 32) => {
  const jpeg = await sharp({
    create: {
      width: 32,
      height: 32,
      channels: 3,
      background: '#c05040',
    },
  })
    .jpeg()
    .toBuffer();
  const buffer =
    size > jpeg.length ? Buffer.concat([jpeg, Buffer.alloc(size - jpeg.length)]) : jpeg;
  const form = new FormData();
  form.append('photo', new Blob([buffer], { type: 'image/jpeg' }), 'photo.jpg');
  return form;
};

const closeServer = (server) =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });

before(async () => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/properties', propertyRoute);
  appServer = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => appServer.once('listening', resolve));
  appUrl = `http://127.0.0.1:${appServer.address().port}`;
});

beforeEach(() => {
  userRecord = {
    _id: sellerId,
    role: 'seller',
    isVerified: true,
    deleted: false,
  };
  sessionRecord = {
    _id: 'fedcbafedcbafedcbafedcba',
    userId: sellerId,
    lastSeenAt: new Date(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
  };
  properties = [makeProperty()];
  cloudinaryRequests.length = 0;
  cloudinaryUploadCount = 0;
  failCloudinaryUploadAt = 0;

  User.findOne = () => ({ select: async () => userRecord });
  UserSession.findOne = async () => sessionRecord;
  Property.findOne = (query) => {
    const property =
      properties.find(
      (property) =>
        property._id === query._id &&
        (!query.sellerId || String(property.sellerId) === String(query.sellerId)),
      ) || null;
    return {
      lean: async () => property,
      then: (resolve, reject) =>
        Promise.resolve(property).then(resolve, reject),
    };
  };
});

after(async () => {
  Property.findOne = originalPropertyFindOne;
  User.findOne = originalUserFindOne;
  UserSession.findOne = originalSessionFindOne;
  cloudinary.config(originalCloudinaryConfig);
  await closeServer(appServer);
  await closeServer(cloudinaryServer);
});

test('accepts a 5 MB photo and stores thumbnail, card, full, and WebP variants', async () => {
  const form = await makePhotoUpload(5 * 1024 * 1024);
  const response = await request('POST', `/${listingId}/photos`, form);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(cloudinaryUploadCount, 4);
  assert.equal(body.photos.length, 1);
  assert.equal(body.photos[0].isCover, true);
  assert.equal(body.autoCoverSet, true);
  assert.ok(body.photos[0].thumbnailUrl);
  assert.ok(body.photos[0].cardUrl);
  assert.ok(body.photos[0].url);
  assert.ok(body.photos[0].webpUrl);
  assert.equal(properties[0].photos[0].publicIds.length, 4);
});

test('creates 300px, 800px, 1600px, and full-size WebP variants', async () => {
  const source = await sharp({
    create: {
      width: 1800,
      height: 1000,
      channels: 3,
      background: '#c05040',
    },
  })
    .jpeg()
    .toBuffer();
  const variants = await createPropertyPhotoVariants(source);

  assert.equal((await sharp(variants.thumbnail).metadata()).width, 300);
  assert.equal((await sharp(variants.card).metadata()).width, 800);
  assert.equal((await sharp(variants.full).metadata()).width, 1600);
  const webpMetadata = await sharp(variants.webp).metadata();
  assert.equal(webpMetadata.width, 1600);
  assert.equal(webpMetadata.format, 'webp');
});

test('rejects the 21st photo before uploading it', async () => {
  properties[0].photos = Array.from({ length: 20 }, (_, index) => ({
    _id: `aaaaaaaaaaaaaaaaaaaa${String(index).padStart(4, '0')}`,
    url: `https://example.test/${index}.jpg`,
    publicId: `photo-${index}`,
    publicIds: [`photo-${index}`],
    sortOrder: index,
    isCover: index === 0,
  }));
  const form = await makePhotoUpload();

  const response = await request('POST', `/${listingId}/photos`, form);

  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /at most 20 photos/i);
  assert.equal(cloudinaryUploadCount, 0);
  assert.equal(properties[0].photos.length, 20);
});

test('rejects photos larger than 10 MB and unsupported photo types', async () => {
  const oversizedForm = await makePhotoUpload(10 * 1024 * 1024 + 1);
  const oversizedResponse = await request(
    'POST',
    `/${listingId}/photos`,
    oversizedForm,
  );
  assert.equal(oversizedResponse.status, 413);

  const unsupportedForm = new FormData();
  unsupportedForm.append(
    'photo',
    new Blob([Buffer.from('not an image')], { type: 'application/pdf' }),
    'document.pdf',
  );
  const unsupportedResponse = await request(
    'POST',
    `/${listingId}/photos`,
    unsupportedForm,
  );
  assert.equal(unsupportedResponse.status, 400);
  assert.equal(cloudinaryUploadCount, 0);
});

test('rejects photo uploads for non-draft listings', async () => {
  properties[0].stage = 'active';
  const form = await makePhotoUpload();

  const response = await request('POST', `/${listingId}/photos`, form);

  assert.equal(response.status, 403);
  assert.equal(cloudinaryUploadCount, 0);
  assert.equal(properties[0].photos.length, 0);
});

test('cleans up partial Cloudinary uploads and leaves the listing unchanged', async () => {
  failCloudinaryUploadAt = 2;
  const form = await makePhotoUpload();

  const response = await request('POST', `/${listingId}/photos`, form);

  assert.equal(response.status, 500);
  assert.equal(properties[0].photos.length, 0);
  assert.equal(properties[0].saved, undefined);
  assert.equal(
    cloudinaryRequests.filter((call) => call.url.endsWith('/destroy')).length,
    1,
  );
});

test('reorders photos and returns the persisted order from GET', async () => {
  properties[0].photos = [
    {
      _id: photoOneId,
      url: 'https://example.test/one.jpg',
      publicId: 'one',
      publicIds: ['one'],
      sortOrder: 0,
      isCover: true,
    },
    {
      _id: photoTwoId,
      url: 'https://example.test/two.jpg',
      publicId: 'two',
      publicIds: ['two'],
      sortOrder: 1,
      isCover: false,
    },
  ];

  const reorderResponse = await request(
    'PATCH',
    `/${listingId}/photos/reorder`,
    { orderedIds: [photoTwoId, photoOneId] },
  );
  assert.equal(reorderResponse.status, 200);
  assert.deepEqual(
    (await reorderResponse.json()).photos.map((photo) => photo.id),
    [photoTwoId, photoOneId],
  );

  const getResponse = await request('GET', `/${listingId}`);
  const getBody = await getResponse.json();
  assert.equal(getResponse.status, 200);
  assert.deepEqual(
    getBody.property.photos.map((photo) => photo.id),
    [photoTwoId, photoOneId],
  );
  assert.deepEqual(
    getBody.property.photos.map((photo) => photo.sortOrder),
    [0, 1],
  );
});

test('deletes every stored variant and removes the photo from the listing', async () => {
  properties[0].photos = [
    {
      _id: photoOneId,
      url: 'https://example.test/one.jpg',
      publicId: 'one-full',
      publicIds: ['one-thumb', 'one-card', 'one-full', 'one-webp'],
      sortOrder: 0,
      isCover: true,
    },
  ];

  const response = await request(
    'DELETE',
    `/${listingId}/photos/${photoOneId}`,
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(properties[0].photos.length, 0);
  assert.equal(body.photos.length, 0);
  assert.equal(
    cloudinaryRequests.filter((call) => call.url.endsWith('/destroy')).length,
    4,
  );
});

test('setting a cover unsets the previous cover', async () => {
  properties[0].photos = [
    {
      _id: photoOneId,
      url: 'https://example.test/one.jpg',
      publicId: 'one',
      publicIds: ['one'],
      sortOrder: 0,
      isCover: true,
    },
    {
      _id: photoTwoId,
      url: 'https://example.test/two.jpg',
      publicId: 'two',
      publicIds: ['two'],
      sortOrder: 1,
      isCover: false,
    },
  ];

  const response = await request(
    'PATCH',
    `/${listingId}/photos/${photoTwoId}`,
    { isCover: true },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(
    (await response.json()).photos.map((photo) => photo.isCover),
    [false, true],
  );
});
