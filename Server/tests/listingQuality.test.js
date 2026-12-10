import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'listing-quality-test-secret';

const [
  { default: propertyRoute },
  { default: Property },
  { default: User },
  { default: UserSession },
  { default: SellerVerification },
  { default: PropertyTransition },
  { AUTH_COOKIE_NAME },
  { default: transporter },
] = await Promise.all([
  import('../routes/propertyRoutes.js'),
  import('../models/Property.js'),
  import('../models/User.js'),
  import('../models/UserSession.js'),
  import('../models/SellerVerification.js'),
  import('../models/PropertyTransition.js'),
  import('../utils/authCookie.js'),
  import('../config/mailer.js'),
]);

const originals = {
  propertyFindOne: Property.findOne,
  propertyCreate: Property.create,
  propertyFind: Property.find,
  propertyFindOneAndUpdate: Property.findOneAndUpdate,
  userFindOne: User.findOne,
  sessionFindOne: UserSession.findOne,
  verificationFindOne: SellerVerification.findOne,
  transitionCreate: PropertyTransition.create,
  sendMail: transporter.sendMail,
};

const sellerId = '0123456789abcdef01234567';
const listingId = 'abcdefabcdefabcdefabcdef';
let appServer;
let appUrl;
let properties;
let transitions;

const completeListing = {
  title: 'Complete coastal home',
  description: 'A calm home with a garden and a wide kitchen.',
  propertyType: 'house',
  listingMode: 'sale',
  salePrice: 750000,
  photos: [{ url: 'https://cdn.test/photo.jpg', isCover: true }],
  address: '12 Ocean Road, Austin, Texas',
  latitude: 30.2672,
  longitude: -97.7431,
  bedrooms: 3,
  bathrooms: 2,
  area: 1800,
  furnishing: 'unfurnished',
  amenities: ['parking'],
  neighborhoodNotes: 'Quiet street near the river trail.',
};

const makeProperty = (fields) => ({
  _id: listingId,
  sellerId,
  images: [],
  amenities: [],
  photos: [],
  stage: 'draft',
  submittedAt: null,
  approvedAt: null,
  approvedBy: null,
  rejectionReason: null,
  ...fields,
  saved: false,
  async save() {
    this.saved = true;
  },
});

const request = async (method, path, body) => {
  const token = jwt.sign(
    { id: sellerId, sid: 'fedcbafedcbafedcbafedcba' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  const headers = { Cookie: `${AUTH_COOKIE_NAME}=${token}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${appUrl}/api/properties${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
};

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
  properties = [];
  transitions = [];
  User.findOne = () => ({
    select: async () => ({
      _id: sellerId,
      role: 'seller',
      isVerified: true,
      deleted: false,
    }),
  });
  UserSession.findOne = async () => ({
    _id: 'fedcbafedcbafedcbafedcba',
    userId: sellerId,
    lastSeenAt: new Date(),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
  });
  SellerVerification.findOne = async () => ({ status: 'approved' });
  PropertyTransition.create = async (record) => {
    transitions.push(record);
    return record;
  };
  transporter.sendMail = async () => ({ messageId: 'quality-test' });
  Property.findOne = (query) => {
    const found =
      properties.find(
        (property) =>
          property._id === query._id &&
          (!query.sellerId || property.sellerId === query.sellerId) &&
          (!query.stage || property.stage === query.stage),
      ) || null;
    return {
      lean: async () => found,
      then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
    };
  };
});

after(async () => {
  Property.findOne = originals.propertyFindOne;
  Property.create = originals.propertyCreate;
  Property.find = originals.propertyFind;
  Property.findOneAndUpdate = originals.propertyFindOneAndUpdate;
  User.findOne = originals.userFindOne;
  UserSession.findOne = originals.sessionFindOne;
  SellerVerification.findOne = originals.verificationFindOne;
  PropertyTransition.create = originals.transitionCreate;
  transporter.sendMail = originals.sendMail;
  await new Promise((resolve, reject) =>
    appServer.close((error) => (error ? reject(error) : resolve())),
  );
});

test('an incomplete draft cannot be submitted and lists what is missing', async () => {
  const draft = makeProperty({ title: 'Only a title' });
  properties.push(draft);

  const response = await request('POST', `/${listingId}/submit`, {});
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.message, 'Incomplete listing');
  assert.ok(Array.isArray(body.missing));
  assert.ok(body.missing.includes('Description missing'));
  assert.ok(body.missing.includes('Cover photo missing'));
  assert.ok(body.completenessScore < 80);
  assert.equal(draft.stage, 'draft');
  assert.equal(draft.saved, false);
});

test('a complete draft is submitted for review', async () => {
  const draft = makeProperty({ ...completeListing });
  properties.push(draft);

  const response = await request('POST', `/${listingId}/submit`, {});
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'pending_review');
  assert.equal(body.property.completenessScore, 100);
  assert.equal(body.property.profanityFlagged, false);
  assert.equal(draft.completenessScore, 100);
  assert.equal(transitions.length, 1);
});

test('a profane title blocks submission and reports the word', async () => {
  const draft = makeProperty({
    ...completeListing,
    title: 'Fucking great villa with a view',
  });
  properties.push(draft);

  const response = await request('POST', `/${listingId}/submit`, {});
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.message, 'Listing contains flagged content');
  assert.deepEqual(body.reason, ['fucking']);
  assert.equal(draft.stage, 'draft');
  assert.equal(draft.saved, false);
});

test('a bad word in the description flags the draft when it is saved', async () => {
  const draft = makeProperty({ ...completeListing, description: 'A quiet home.' });
  properties.push(draft);

  const response = await request('PATCH', `/${listingId}/draft`, {
    description: 'A quiet home with a shit view of the car park.',
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(draft.profanityFlagged, true);
  assert.equal(draft.profanityReason, 'shit');
  assert.equal(body.property.profanityFlagged, true);
  assert.equal(body.property.profanityReason, 'shit');
  assert.equal(draft.saved, true);
});
