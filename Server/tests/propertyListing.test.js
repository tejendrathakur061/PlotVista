import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'property-listing-test-secret';

const [
  { default: propertyRoute },
  { default: authRoute },
  { default: Property },
  { default: User },
  { default: UserSession },
  { default: SellerVerification },
  { default: PropertyTransition },
  { DEFAULT_EXPIRY_DAYS },
  {
    canTransition,
    getAdminAllowedActions,
    getOwnerAllowedActions,
    PROPERTY_TRANSITIONS,
  },
  { createRenewalToken },
  { AUTH_COOKIE_NAME },
  { signup },
  { default: transporter },
] = await Promise.all([
  import('../routes/propertyRoutes.js'),
  import('../routes/authRoutes.js'),
  import('../models/Property.js'),
  import('../models/User.js'),
  import('../models/UserSession.js'),
  import('../models/SellerVerification.js'),
  import('../models/PropertyTransition.js'),
  import('../config/listingLifecycle.js'),
  import('../config/propertyLifecycle.js'),
  import('../utils/renewalLink.js'),
  import('../utils/authCookie.js'),
  import('../controllers/authController.js'),
  import('../config/mailer.js'),
]);

const originalUserFindOne = User.findOne;
const originalUserFindById = User.findById;
const originalSessionFindOne = UserSession.findOne;
const originalVerificationFindOne = SellerVerification.findOne;
const originalPropertyCreate = Property.create;
const originalPropertyFind = Property.find;
const originalPropertyFindOne = Property.findOne;
const originalPropertyFindOneAndUpdate = Property.findOneAndUpdate;
const originalPropertyExists = Property.exists;
const originalPropertyTransitionCreate = PropertyTransition.create;
const originalSendMail = transporter.sendMail;

const sellerId = '0123456789abcdef01234567';
const listingId = 'abcdefabcdefabcdefabcdef';
let appServer;
let appUrl;
let userRecord;
let sessionRecord;
let properties;
let sellerVerification;
let sentApprovalEmails;
let failApprovalEmail;
let transitions;

const listingDetails = {
  title: 'Coastal home',
  description: 'A thoughtfully designed home by the coast.',
  propertyType: 'house',
  listingType: 'sale',
  agentName: 'Alex Agent',
  price: 2500000,
  location: 'Malibu',
};

/** Complete listing used by every test that expects a successful submit. */
const completeListing = {
  ...listingDetails,
  listingMode: 'sale',
  salePrice: 2500000,
  photos: [{ url: 'https://cdn.test/photo.jpg', isCover: true }],
  address: 'Malibu, California',
  latitude: 34.0259,
  longitude: -118.7798,
  bedrooms: 4,
  bathrooms: 3,
  area: 2400,
  furnishing: 'furnished',
  amenities: ['parking'],
  neighborhoodNotes: 'Steps from the beach.',
};

const makeProperty = (propertiesToSet) => ({
  _id: propertiesToSet._id || listingId,
  images: [],
  submittedAt: null,
  approvedAt: null,
  approvedBy: null,
  rejectionReason: null,
  expiresAt: null,
  ...propertiesToSet,
  save: async function () {
    this.saved = true;
  },
});

const request = async (method, path, body, role = 'seller') => {
  userRecord.role = role;
  const token = jwt.sign(
    { id: userRecord._id, sid: sessionRecord._id },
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

const DAY_MS = 24 * 60 * 60 * 1000;
const assertFreshExpiry = (value) => {
  assert.ok(value, 'expiry should be set');
  const expected = Date.now() + DEFAULT_EXPIRY_DAYS * DAY_MS;
  const delta = Math.abs(new Date(value).getTime() - expected);
  assert.ok(
    delta < 60 * 1000,
    `expiry should be about ${DEFAULT_EXPIRY_DAYS} days out (delta ${delta}ms)`,
  );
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
  app.use('/api/auth', authRoute);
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
  sellerVerification = { status: 'approved' };
  properties = [];
  sentApprovalEmails = [];
  failApprovalEmail = false;
  transitions = [];

  PropertyTransition.create = async (record) => {
    transitions.push(record);
    return record;
  };

  User.findOne = () => ({ select: async () => userRecord });
  User.findById = () => ({
    select: async () => ({ name: '<Seller>', email: 'seller@example.test' }),
  });
  UserSession.findOne = async () => sessionRecord;
  SellerVerification.findOne = async () => sellerVerification;
  transporter.sendMail = async (message) => {
    sentApprovalEmails.push(message);
    if (failApprovalEmail) throw new Error('SMTP service unavailable.');
    return { messageId: 'approval-email-test' };
  };
  Property.create = async (fields) => {
    const property = makeProperty({
      ...fields,
      _id: listingId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    properties.push(property);
    return property;
  };
  Property.findOne = (query) => {
    const property =
      properties.find(
      (property) =>
        property._id === query._id &&
        (!query.sellerId || property.sellerId === query.sellerId) &&
        (!query.stage || property.stage === query.stage),
      ) || null;
    return {
      lean: async () => property,
      then: (resolve, reject) =>
        Promise.resolve(property).then(resolve, reject),
    };
  };
  Property.findOneAndUpdate = async (query, update) => {
    const property = properties.find(
      (item) =>
        item._id === query._id &&
        (!query.stage || item.stage === query.stage),
    );
    if (!property) return null;
    Object.assign(property, update.$set);
    return property;
  };
  Property.exists = async (query) =>
    properties.some((property) => property._id === query._id);
  Property.find = (query) => {
    const result = {
      sort() {
        return this;
      },
      populate() {
        return this;
      },
      lean: async () =>
        properties.filter((property) =>
          Object.entries(query).every(([field, value]) =>
            value && typeof value === 'object' && Array.isArray(value.$in)
              ? value.$in.includes(property[field])
              : property[field] === value,
          ),
        ),
    };
    return result;
  };
});

after(async () => {
  User.findOne = originalUserFindOne;
  User.findById = originalUserFindById;
  UserSession.findOne = originalSessionFindOne;
  SellerVerification.findOne = originalVerificationFindOne;
  Property.create = originalPropertyCreate;
  Property.find = originalPropertyFind;
  Property.findOne = originalPropertyFindOne;
  Property.findOneAndUpdate = originalPropertyFindOneAndUpdate;
  Property.exists = originalPropertyExists;
  PropertyTransition.create = originalPropertyTransitionCreate;
  transporter.sendMail = originalSendMail;
  await closeServer(appServer);
});

test('new listing submissions enter pending review without accepting a status', async () => {
  const response = await request('POST', '/', listingDetails);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.property.stage, 'pending_review');
  assert.equal(Object.hasOwn(body.property, 'publishedAt'), false);

  const invalidResponse = await request('POST', '/', {
    ...listingDetails,
    stage: 'active',
  });
  assert.equal(invalidResponse.status, 400);
  assert.match((await invalidResponse.json()).message, /managed automatically/);

  const invalidUpdate = await request('PATCH', `/${listingId}`, {
    ...listingDetails,
    status: 'active',
  });
  assert.equal(invalidUpdate.status, 400);
  assert.equal(properties[0].stage, 'pending_review');
  assert.equal(properties.length, 1);
});

test('drafts save as draft and seller submission moves a draft to pending', async () => {
  const createdResponse = await request(
    'POST',
    '/drafts',
    completeListing,
  );
  const createdBody = await createdResponse.json();
  assert.equal(createdResponse.status, 201);
  assert.equal(createdBody.property.stage, 'draft');

  const submitResponse = await request(
    'POST',
    `/${listingId}/submit`,
    { title: 'Updated coastal home' },
  );
  const submitBody = await submitResponse.json();

  assert.equal(submitResponse.status, 200);
  assert.equal(submitBody.property.stage, 'pending_review');
  assert.equal(submitBody.property.title, 'Updated coastal home');
  assert.ok(submitBody.property.submittedAt);
  assert.equal(submitBody.property.approvedAt, null);
  assert.equal(submitBody.property.approvedBy, null);
  assert.equal(submitBody.property.rejectionReason, null);

  const repeatedSubmit = await request('POST', `/${listingId}/submit`, {});
  assert.equal(repeatedSubmit.status, 409);
});

test('creates a Stage 4 draft from the Step 1 fields and records resume step', async () => {
  const response = await request('POST', '/drafts', {
    title: 'Stage 4 home',
    description: '',
    propertyType: 'apartment',
    listingMode: 'sale',
    wizardLastStep: 2,
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.property.stage, 'draft');
  assert.equal(body.property.title, 'Stage 4 home');
  assert.equal(body.property.description, '');
  assert.equal(body.property.propertyType, 'apartment');
  assert.equal(body.property.listingMode, 'sale');
  assert.equal(body.property.wizardLastStep, 2);

  const myListingsResponse = await request('GET', '/me');
  const myListingsBody = await myListingsResponse.json();
  assert.equal(myListingsResponse.status, 200);
  assert.equal(myListingsBody.properties[0].id, body.property.id);

  const refreshedResponse = await request('GET', `/${body.property.id}`);
  const refreshedBody = await refreshedResponse.json();
  assert.equal(refreshedResponse.status, 200);
  assert.equal(refreshedBody.property.title, 'Stage 4 home');
  assert.equal(refreshedBody.property.wizardLastStep, 2);
});

test('Stage 4 draft schema allows the wizard to collect later-step fields later', async () => {
  const draft = new Property({
    sellerId,
    stage: 'draft',
    title: 'Stage 4 home',
    propertyType: 'apartment',
    listingMode: 'sale',
    wizardLastStep: 2,
  });

  await draft.validate();

  assert.equal(draft.title, 'Stage 4 home');
  assert.equal(draft.description, undefined);
  assert.equal(draft.wizardLastStep, 2);
});

test('Stage 4 submissions populate legacy listing fields and allow optional details', async () => {
  const draft = new Property({
    sellerId,
    stage: 'pending_review',
    title: 'Stage 4 home',
    description: '',
    propertyType: 'apartment',
    listingMode: 'sale',
    listingType: 'sale',
    salePrice: 250000,
    price: 250000,
  });

  await draft.validate();
  assert.equal(draft.location, undefined);
  assert.equal(draft.agentName, undefined);
});

test('Stage 4 draft submission derives legacy sale fields', async () => {
  const draft = makeProperty({
    ...completeListing,
    sellerId,
    stage: 'draft',
    title: 'Stage 4 home',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: 250000,
    address: 'Jaipur, Rajasthan, India',
  });
  properties.push(draft);

  const response = await request('POST', `/${listingId}/submit`, {});
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'pending_review');
  assert.equal(draft.listingType, 'sale');
  assert.equal(draft.price, 250000);
  assert.equal(draft.location, 'Jaipur, Rajasthan, India');
});

test('Stage 4 submission rejects a missing price without changing the draft', async () => {
  const draft = makeProperty({
    sellerId,
    stage: 'draft',
    title: 'Stage 4 home',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: null,
  });
  properties.push(draft);

  const response = await request('POST', `/${listingId}/submit`, {});
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.message, 'Incomplete listing');
  assert.ok(body.missing.includes('Sale price missing'));
  assert.equal(draft.stage, 'draft');
  assert.equal(draft.saved, undefined);
});

test('seller verification is required before validating a draft submission', async () => {
  const draft = makeProperty({
    sellerId,
    stage: 'draft',
    title: 'Saved draft',
  });
  properties.push(draft);

  sellerVerification = {
    status: 'rejected',
    rejectionReason: 'Document expired.',
  };
  const response = await request('POST', `/${listingId}/submit`, {
    title: 'Must not be applied',
  });

  assert.equal(response.status, 403);
  assert.match((await response.json()).message, /Document expired/);
  assert.equal(draft.stage, 'draft');
  assert.equal(draft.title, 'Saved draft');
  assert.equal(draft.saved, undefined);

  sellerVerification = { status: 'pending' };
  const pendingResponse = await request('POST', `/${listingId}/submit`, {});
  assert.equal(pendingResponse.status, 403);
  assert.match((await pendingResponse.json()).message, /pending/i);

  sellerVerification = null;
  const missingResponse = await request('POST', `/${listingId}/submit`, {});
  assert.equal(missingResponse.status, 403);
  assert.match((await missingResponse.json()).message, /complete seller verification/i);
  assert.equal(draft.stage, 'draft');
});

test('a rejected agent cannot create a listing that goes to review', async () => {
  sellerVerification = {
    status: 'rejected',
    rejectionReason: 'ID document expired.',
  };

  const response = await request('POST', '/', listingDetails);
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.match(body.message, /rejected/i);
  assert.match(body.message, /ID document expired/);
  assert.match(body.message, /Submit a listing from a draft after approval/);
  assert.equal(properties.length, 0);
  assert.equal(transitions.length, 0);
});

test('a pending agent cannot create a listing that goes to review', async () => {
  sellerVerification = { status: 'pending' };

  const response = await request('POST', '/', listingDetails);
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.match(body.message, /pending/i);
  assert.match(body.message, /Submit a listing from a draft after approval/);
  assert.equal(properties.length, 0);

  // Drafts stay open while the agent waits for approval.
  const draft = await request('POST', '/drafts', listingDetails);
  assert.equal(draft.status, 201);
  assert.equal((await draft.json()).property.stage, 'draft');
});

test('an approved agent can still create a listing that goes to review', async () => {
  sellerVerification = { status: 'approved' };

  const response = await request('POST', '/', listingDetails);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.property.stage, 'pending_review');
  assert.equal(properties.length, 1);
});

test('a verified seller can submit when the legacy status field is pending', async () => {
  sellerVerification = { status: 'pending', isVerified: true };
  const draft = makeProperty({
    ...completeListing,
    sellerId,
    stage: 'draft',
    title: 'Verified seller draft',
  });
  properties.push(draft);

  const response = await request('POST', `/${listingId}/submit`, {});
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'pending_review');
  assert.equal(draft.stage, 'pending_review');
});

test('draft PATCH rejects non-draft listings without changing lifecycle metadata', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      submittedAt: new Date(),
      approvedAt: new Date(),
      approvedBy: sellerId,
      rejectionReason: 'Old rejection',
      expiresAt: new Date(),
      ...listingDetails,
    }),
  );

  const response = await request(
    'PATCH',
    `/${listingId}/draft`,
    { ...listingDetails, title: 'Updated coastal home' },
  );
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.match(body.message, /draft listings/i);
  assert.equal(properties[0].stage, 'active');
  assert.equal(properties[0].submittedAt instanceof Date, true);
  assert.equal(properties[0].approvedAt instanceof Date, true);
  assert.equal(properties[0].approvedBy, sellerId);
  assert.equal(properties[0].rejectionReason, 'Old rejection');
  assert.equal(properties[0].expiresAt instanceof Date, true);
  assert.equal(properties[0].title, listingDetails.title);
  assert.equal(properties[0].saved, undefined);
});

test('draft PATCH rejects a non-owner', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId: 'abcdefabcdefabcdefabcdef',
      stage: 'draft',
      ...listingDetails,
    }),
  );

  const response = await request('PATCH', `/${listingId}/draft`, {
    title: 'Unauthorized edit',
  });

  assert.equal(response.status, 403);
  assert.match((await response.json()).message, /listing owner/i);
  assert.equal(properties[0].title, listingDetails.title);
  assert.equal(properties[0].saved, undefined);
});

test('draft PATCH rejects mixed sale and rental pricing', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'draft',
      listingMode: 'sale',
      salePrice: 500000,
      ...listingDetails,
    }),
  );

  const response = await request('PATCH', `/${listingId}/draft`, {
    listingMode: 'sale',
    salePrice: 500000,
    rentAmount: 2500,
    rentPeriod: 'monthly',
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /pricing fields/i);
  assert.equal(properties[0].salePrice, 500000);
  assert.equal(properties[0].rentAmount, undefined);
  assert.equal(properties[0].saved, undefined);
});

test('draft PATCH rejects amenities outside the configured list', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'draft',
      amenities: ['pool'],
      ...listingDetails,
    }),
  );

  const response = await request('PATCH', `/${listingId}/draft`, {
    amenities: ['pool', 'private-cinema'],
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /amenities/i);
  assert.deepEqual(properties[0].amenities, ['pool']);
  assert.equal(properties[0].saved, undefined);
});

test('draft PATCH saves Stage 4 details and clears type-specific data on type change', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'draft',
      propertyType: 'house',
      typeSpecific: { floors: 2 },
      ...listingDetails,
    }),
  );

  const response = await request('PATCH', `/${listingId}/draft`, {
    propertyType: 'apartment',
    typeSpecific: { floor: 3 },
    listingMode: 'rent',
    salePrice: null,
    rentAmount: 2400,
    rentPeriod: 'monthly',
    deposit: 500,
    maintenance: 100,
    amenities: ['pool', 'balcony'],
    wizardLastStep: 4,
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'draft');
  assert.equal(body.property.propertyType, 'apartment');
  assert.deepEqual(body.property.typeSpecific, {});
  assert.equal(body.property.listingMode, 'rent');
  assert.equal(body.property.salePrice, null);
  assert.equal(body.property.rentAmount, 2400);
  assert.equal(body.property.rentPeriod, 'monthly');
  assert.deepEqual(body.property.amenities, ['pool', 'balcony']);
  assert.equal(body.property.wizardLastStep, 4);
});

test('seller can withdraw an active listing and cannot withdraw it twice', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      submittedAt: new Date(),
      approvedAt: new Date(),
      approvedBy: sellerId,
      rejectionReason: 'Old rejection',
      expiresAt: new Date(),
      ...listingDetails,
    }),
  );

  const response = await request('POST', `/${listingId}/withdraw`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'withdrawn');
  assert.equal(properties[0].stage, 'withdrawn');
  assert.deepEqual(
    transitions.map((record) => [record.from, record.to, record.actor]),
    [['active', 'withdrawn', sellerId]],
  );

  const repeatedResponse = await request('POST', `/${listingId}/withdraw`);
  assert.equal(repeatedResponse.status, 409);
  assert.match((await repeatedResponse.json()).message, /withdrawn/i);
  assert.equal(transitions.length, 1);
});

test('active listings cannot be edited directly', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      publishedAt: new Date(),
      ...listingDetails,
    }),
  );

  const response = await request('PATCH', `/${listingId}`, {
    title: 'Unauthorized edit',
  });

  assert.equal(response.status, 409);
  assert.match((await response.json()).message, /draft listings/i);
  assert.equal(properties[0].title, listingDetails.title);
});

test('seller listing endpoint returns drafts, pending, and active properties', async () => {
  properties = ['draft', 'pending_review', 'active'].map((stage, index) =>
    makeProperty({
      _id: `${index}`.padStart(24, 'a'),
      sellerId,
      stage,
      ...listingDetails,
    }),
  );

  const response = await request('GET', '/me');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(
    body.properties.map((property) => property.stage),
    ['draft', 'pending_review', 'active'],
  );
});

test('only admins can approve pending listings and active status is server-set', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'pending_review',
      ...listingDetails,
      title: 'Coastal <home>',
    }),
  );

  const sellerAttempt = await request(
    'PATCH',
    `/${listingId}/approve`,
    undefined,
    'seller',
  );
  assert.equal(sellerAttempt.status, 403);
  assert.equal(properties[0].stage, 'pending_review');
  assert.equal(sentApprovalEmails.length, 0);
  const sellerQueue = await request(
    'GET',
    '/admin/pending',
    undefined,
    'seller',
  );
  assert.equal(sellerQueue.status, 403);

  const adminQueue = await request(
    'GET',
    '/admin/pending',
    undefined,
    'admin',
  );
  assert.equal(adminQueue.status, 200);
  assert.equal((await adminQueue.json()).properties.length, 1);

  const approval = await request(
    'PATCH',
    `/${listingId}/approve`,
    undefined,
    'admin',
  );
  const approvalBody = await approval.json();
  assert.equal(approval.status, 200);
  assert.equal(approvalBody.property.stage, 'active');
  assert.ok(approvalBody.property.approvedAt);
  assert.equal(approvalBody.property.approvedBy, sellerId);
  assert.equal(approvalBody.property.rejectionReason, null);
  assert.equal(approvalBody.notificationSent, true);
  assert.equal(sentApprovalEmails.length, 1);
  assert.equal(sentApprovalEmails[0].to, 'seller@example.test');
  assert.match(sentApprovalEmails[0].from, /PlotVista/);
  assert.match(sentApprovalEmails[0].subject, /Congratulations/);
  assert.match(sentApprovalEmails[0].html, /Congratulations, &lt;Seller&gt;!/);
  assert.match(sentApprovalEmails[0].html, /Coastal &lt;home&gt;/);
  assert.doesNotMatch(sentApprovalEmails[0].html, /<Seller>/);
  assert.match(sentApprovalEmails[0].html, /please do not reply/i);

  const repeatedApproval = await request(
    'PATCH',
    `/${listingId}/approve`,
    undefined,
    'admin',
  );
  assert.equal(repeatedApproval.status, 409);
  assert.equal(sentApprovalEmails.length, 1);
});

test('admins can reject pending listings with a reason', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'pending_review',
      submittedAt: new Date(),
      approvedAt: new Date(),
      approvedBy: sellerId,
      ...listingDetails,
    }),
  );

  const invalidResponse = await request(
    'POST',
    `/${listingId}/reject`,
    { rejectionReason: '  ' },
    'admin',
  );
  assert.equal(invalidResponse.status, 400);
  const tooLongResponse = await request(
    'POST',
    `/${listingId}/reject`,
    { rejectionReason: 'x'.repeat(501) },
    'admin',
  );
  assert.equal(tooLongResponse.status, 400);

  const sellerResponse = await request(
    'POST',
    `/${listingId}/reject`,
    { rejectionReason: 'Incomplete details.' },
    'seller',
  );
  assert.equal(sellerResponse.status, 403);

  const response = await request(
    'POST',
    `/${listingId}/reject`,
    { rejectionReason: 'Incomplete details.' },
    'admin',
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'draft');
  assert.equal(body.property.rejectionReason, 'Incomplete details.');
  assert.equal(body.property.submittedAt, null);
  assert.equal(body.property.approvedAt, null);
  assert.equal(body.property.approvedBy, null);

  const repeatedResponse = await request(
    'POST',
    `/${listingId}/reject`,
    { rejectionReason: 'Another reason.' },
    'admin',
  );
  assert.equal(repeatedResponse.status, 409);

  const missingResponse = await request(
    'POST',
    '/aaaaaaaaaaaaaaaaaaaaaaaa/reject',
    { rejectionReason: 'Incomplete details.' },
    'admin',
  );
  assert.equal(missingResponse.status, 404);
});

test('email failure leaves the listing active and reports notification status', async () => {
  failApprovalEmail = true;
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'pending_review',
      ...listingDetails,
    }),
  );

  const response = await request(
    'PATCH',
    `/${listingId}/approve`,
    undefined,
    'admin',
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.property.stage, 'active');
  assert.equal(body.notificationSent, false);
  assert.match(body.message, /could not be sent/);
  assert.equal(sentApprovalEmails.length, 1);
});

test('AC1: an agent can withdraw an active listing', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
  );

  const response = await request('POST', `/${listingId}/withdraw`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'withdrawn');
  assert.deepEqual(transitions, [
    {
      propertyId: listingId,
      from: 'active',
      to: 'withdrawn',
      actor: sellerId,
    },
  ]);
});

test('AC2: an agent cannot withdraw draft or pending listings', async () => {
  const pendingId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'draft',
      ...listingDetails,
    }),
    makeProperty({
      _id: pendingId,
      sellerId,
      stage: 'pending_review',
      ...listingDetails,
    }),
  );

  const draftResponse = await request('POST', `/${listingId}/withdraw`);
  assert.equal(draftResponse.status, 409);
  assert.match(
    (await draftResponse.json()).message,
    /"draft" to "withdrawn"/,
  );

  const pendingResponse = await request('POST', `/${pendingId}/withdraw`);
  assert.equal(pendingResponse.status, 409);
  assert.match(
    (await pendingResponse.json()).message,
    /"pending_review" to "withdrawn"/,
  );

  assert.equal(properties[0].stage, 'draft');
  assert.equal(properties[1].stage, 'pending_review');
  assert.equal(transitions.length, 0);
});

test('AC5: a disallowed transition is refused with a clear error', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
  );

  const soldResponse = await request(
    'POST',
    `/${listingId}/sold`,
    undefined,
    'admin',
  );
  assert.equal(soldResponse.status, 409);
  assert.match(
    (await soldResponse.json()).message,
    /"active" to "sold"/,
  );

  const sellerUnderOffer = await request(
    'POST',
    `/${listingId}/under-offer`,
    undefined,
    'seller',
  );
  assert.equal(sellerUnderOffer.status, 403);

  const sellerExpire = await request(
    'POST',
    `/${listingId}/expire`,
    undefined,
    'seller',
  );
  assert.equal(sellerExpire.status, 403);

  assert.equal(properties[0].stage, 'active');
  assert.equal(transitions.length, 0);
});

test('AC6: every stage change writes a transition record', async () => {
  const created = await request('POST', '/drafts', completeListing);
  assert.equal(created.status, 201);
  await request('POST', `/${listingId}/submit`, {});
  await request('PATCH', `/${listingId}/approve`, undefined, 'admin');

  assert.deepEqual(
    transitions.map((record) => [record.from, record.to, record.actor]),
    [
      [null, 'draft', sellerId],
      ['draft', 'pending_review', sellerId],
      ['pending_review', 'active', sellerId],
    ],
  );
});

test('admin can move an active listing through under offer to sold', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
  );

  const underOffer = await request(
    'POST',
    `/${listingId}/under-offer`,
    undefined,
    'admin',
  );
  assert.equal(underOffer.status, 200);
  assert.equal((await underOffer.json()).property.stage, 'under_offer');

  const sold = await request('POST', `/${listingId}/sold`, undefined, 'admin');
  assert.equal(sold.status, 200);
  assert.equal((await sold.json()).property.stage, 'sold');

  const repeat = await request('POST', `/${listingId}/sold`, undefined, 'admin');
  assert.equal(repeat.status, 409);

  assert.deepEqual(
    transitions.map((record) => [record.from, record.to]),
    [
      ['active', 'under_offer'],
      ['under_offer', 'sold'],
    ],
  );
});

test('withdrawn and expired listings can be reactivated by their owner', async () => {
  const expiredId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'withdrawn',
      ...listingDetails,
    }),
    makeProperty({
      _id: expiredId,
      sellerId,
      stage: 'expired',
      ...listingDetails,
    }),
  );

  const withdrawnResponse = await request(
    'POST',
    `/${listingId}/reactivate`,
  );
  assert.equal(withdrawnResponse.status, 200);
  assert.equal(
    (await withdrawnResponse.json()).property.stage,
    'active',
  );

  const expiredResponse = await request('POST', `/${expiredId}/reactivate`);
  assert.equal(expiredResponse.status, 200);
  assert.equal((await expiredResponse.json()).property.stage, 'active');

  assert.deepEqual(
    transitions.map((record) => [record.from, record.to, record.actor]),
    [
      ['withdrawn', 'active', sellerId],
      ['expired', 'active', sellerId],
    ],
  );
});

test('AC7: approving a pending listing stamps expires_at', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'pending_review',
      ...listingDetails,
    }),
  );

  const response = await request(
    'PATCH',
    `/${listingId}/approve`,
    undefined,
    'admin',
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'active');
  assertFreshExpiry(body.property.expires_at);
  assert.equal(properties[0].expires_at instanceof Date, true);
});

test('AC8: renewal from withdrawn or expired gets a fresh expiry', async () => {
  const expiredId = 'cccccccccccccccccccccccc';
  const oldExpiry = new Date('2020-01-01T00:00:00.000Z');
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'withdrawn',
      expires_at: oldExpiry,
      ...listingDetails,
    }),
    makeProperty({
      _id: expiredId,
      sellerId,
      stage: 'expired',
      expires_at: oldExpiry,
      ...listingDetails,
    }),
  );

  const withdrawn = await request('POST', `/${listingId}/reactivate`);
  const withdrawnBody = await withdrawn.json();
  assert.equal(withdrawn.status, 200);
  assert.equal(withdrawnBody.property.stage, 'active');
  assertFreshExpiry(withdrawnBody.property.expires_at);
  assert.notEqual(
    withdrawnBody.property.expires_at,
    oldExpiry.toISOString(),
  );

  const expired = await request('POST', `/${expiredId}/reactivate`);
  const expiredBody = await expired.json();
  assert.equal(expired.status, 200);
  assert.equal(expiredBody.property.stage, 'active');
  assertFreshExpiry(expiredBody.property.expires_at);
  assert.notEqual(expiredBody.property.expires_at, oldExpiry.toISOString());
});

test('AC17: renewal clears the reminder cycle', async () => {
  const previousExpiry = new Date(Date.now() - 24 * 60 * 60 * 1000);
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'expired',
      expires_at: previousExpiry,
      reminderSentForExpiresAt: previousExpiry,
      ...listingDetails,
    }),
  );

  const response = await request('POST', `/${listingId}/reactivate`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'active');
  assert.equal(properties[0].reminderSentForExpiresAt, null);
  assert.notEqual(
    new Date(properties[0].expires_at).getTime(),
    previousExpiry.getTime(),
  );
});

test('AC9: an already-active listing keeps its stored expiry', async () => {
  const storedExpiry = new Date(Date.now() + 5 * DAY_MS);
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      expires_at: storedExpiry,
      ...listingDetails,
    }),
  );

  await request('POST', `/${listingId}/under-offer`, undefined, 'admin');
  const restored = await request(
    'POST',
    `/${listingId}/reactivate`,
    undefined,
    'admin',
  );
  const body = await restored.json();

  assert.equal(restored.status, 200);
  assert.equal(body.property.stage, 'active');
  assert.equal(
    new Date(body.property.expires_at).getTime(),
    storedExpiry.getTime(),
  );
});

test('AC20: listings expose stage-aware allowedActions derived from the rules', async () => {
  const stages = [
    'draft',
    'pending_review',
    'active',
    'withdrawn',
    'expired',
    'under_offer',
    'sold',
    'rented',
  ];
  properties = stages.map((stage, index) =>
    makeProperty({
      _id: `${index}`.padStart(24, 'c'),
      sellerId,
      stage,
      ...listingDetails,
    }),
  );

  const response = await request('GET', '/me');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(
    Object.fromEntries(
      body.properties.map((property) => [
        property.stage,
        property.allowedActions,
      ]),
    ),
    {
      draft: [],
      pending_review: [],
      active: ['Withdraw'],
      withdrawn: ['Renew'],
      expired: ['Renew'],
      under_offer: [],
      sold: [],
      rented: [],
    },
  );
});

test('AC21: withdrawing refreshes the available actions to Renew', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
  );

  const withdrawn = await request('POST', `/${listingId}/withdraw`);
  assert.equal(withdrawn.status, 200);

  const refreshed = await request('GET', '/me');
  const body = await refreshed.json();

  assert.deepEqual(body.properties[0].allowedActions, ['Renew']);
});

test('AC22: only the actions advertised for a stage are accepted', async () => {
  const pendingId = 'dddddddddddddddddddddddd';
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
    makeProperty({
      _id: pendingId,
      sellerId,
      stage: 'pending_review',
      ...listingDetails,
    }),
  );

  // Renew is not advertised for Active.
  const renewActive = await request('POST', `/${listingId}/reactivate`);
  assert.equal(renewActive.status, 409);

  // Withdraw is not advertised for Pending Review.
  const withdrawPending = await request('POST', `/${pendingId}/withdraw`);
  assert.equal(withdrawPending.status, 409);

  assert.equal(properties[0].stage, 'active');
  assert.equal(properties[1].stage, 'pending_review');
});

test('AC23: every advertised action maps to a central seller transition', async () => {
  const stages = [
    'draft',
    'pending_review',
    'active',
    'withdrawn',
    'expired',
    'under_offer',
    'sold',
    'rented',
  ];

  for (const stage of stages) {
    const actions = getOwnerAllowedActions(stage);
    const expected = Object.entries(PROPERTY_TRANSITIONS[stage] ?? {})
      .filter(
        ([to, actors]) =>
          actors.includes('seller') && ['active', 'withdrawn'].includes(to),
      )
      .map(([to]) => (to === 'active' ? 'Renew' : 'Withdraw'));
    assert.deepEqual(actions, expected, `unexpected actions for ${stage}`);

    for (const action of actions) {
      const target = action === 'Withdraw' ? 'withdrawn' : 'active';
      assert.equal(canTransition(stage, target, 'seller'), true);
      assert.notEqual(target, stage);
    }
  }
});

test('AC24: admins see rule-derived actions for live listings', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
    makeProperty({
      _id: 'eeeeeeeeeeeeeeeeeeeeeeee',
      sellerId,
      stage: 'under_offer',
      ...listingDetails,
    }),
    makeProperty({
      _id: 'ffffffffffffffffffffffff',
      sellerId,
      stage: 'sold',
      ...listingDetails,
    }),
  );

  const response = await request('GET', '/admin/live', undefined, 'admin');
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(
    Object.fromEntries(
      body.properties.map((property) => [
        property.stage,
        property.allowedActions,
      ]),
    ),
    {
      active: ['Move to Under Offer'],
      under_offer: ['Mark Sold', 'Mark Rented', 'Back to Active'],
    },
  );
});

test('AC25: Active offers no direct Sold/Rented action and the server refuses it', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
  );

  const listResponse = await request('GET', '/admin/live', undefined, 'admin');
  const [listing] = (await listResponse.json()).properties;
  assert.deepEqual(listing.allowedActions, ['Move to Under Offer']);

  const sold = await request('POST', `/${listingId}/sold`, undefined, 'admin');
  assert.equal(sold.status, 409);
  assert.match((await sold.json()).message, /"active" to "sold"/);

  const rented = await request(
    'POST',
    `/${listingId}/rented`,
    undefined,
    'admin',
  );
  assert.equal(rented.status, 409);
  assert.equal(properties[0].stage, 'active');
});

test('AC26: an under-offer listing can be sold, rented, or returned to active', async () => {
  const soldId = 'aaaaaaaaaaaaaaaaaaaaaaab';
  const rentedId = 'aaaaaaaaaaaaaaaaaaaaaaac';
  const activeId = 'aaaaaaaaaaaaaaaaaaaaaaad';
  properties.push(
    makeProperty({ _id: soldId, sellerId, stage: 'under_offer', ...listingDetails }),
    makeProperty({ _id: rentedId, sellerId, stage: 'under_offer', ...listingDetails }),
    makeProperty({ _id: activeId, sellerId, stage: 'under_offer', ...listingDetails }),
  );

  const sold = await request('POST', `/${soldId}/sold`, undefined, 'admin');
  assert.equal(sold.status, 200);
  assert.equal((await sold.json()).property.stage, 'sold');

  const rented = await request('POST', `/${rentedId}/rented`, undefined, 'admin');
  assert.equal(rented.status, 200);
  assert.equal((await rented.json()).property.stage, 'rented');

  const backToActive = await request(
    'POST',
    `/${activeId}/reactivate`,
    undefined,
    'admin',
  );
  assert.equal(backToActive.status, 200);
  assert.equal((await backToActive.json()).property.stage, 'active');

  assert.deepEqual(
    transitions.map((record) => [record.from, record.to, record.actor]),
    [
      ['under_offer', 'sold', sellerId],
      ['under_offer', 'rented', sellerId],
      ['under_offer', 'active', sellerId],
    ],
  );
});

test('AC27: non-admins cannot read live listings or fire admin actions', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      ...listingDetails,
    }),
  );

  const list = await request('GET', '/admin/live', undefined, 'seller');
  assert.equal(list.status, 403);

  const action = await request(
    'POST',
    `/${listingId}/under-offer`,
    undefined,
    'seller',
  );
  assert.equal(action.status, 403);
  assert.equal(properties[0].stage, 'active');
});

test('AC18: a stale renewal link refuses cleanly without changing stage', async () => {
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      expires_at: new Date(Date.now() + 30 * DAY_MS),
      ...listingDetails,
    }),
  );
  const token = createRenewalToken(listingId);

  const preview = await request('GET', `/${listingId}/renew?token=${token}`);
  const previewBody = await preview.json();
  assert.equal(preview.status, 200);
  assert.equal(previewBody.renewable, false);
  assert.equal(previewBody.newExpiresAt, null);
  assert.equal(previewBody.property.stage, 'active');

  const response = await request(
    'POST',
    `/${listingId}/renew?token=${token}`,
  );
  assert.equal(response.status, 409);
  assert.match((await response.json()).message, /not renewable/i);
  assert.equal(properties[0].stage, 'active');
  assert.equal(transitions.length, 0);

  const invalidToken = await request(
    'GET',
    `/${listingId}/renew?token=not-a-real-token`,
  );
  assert.equal(invalidToken.status, 403);
});

test('AC18b: an active listing inside the reminder window renews in one click', async () => {
  const nearExpiry = new Date(Date.now() + 2 * DAY_MS);
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'active',
      expires_at: nearExpiry,
      reminderSentForExpiresAt: nearExpiry,
      ...listingDetails,
    }),
  );
  const token = createRenewalToken(listingId);

  const preview = await request('GET', `/${listingId}/renew?token=${token}`);
  const previewBody = await preview.json();
  assert.equal(preview.status, 200);
  assert.equal(previewBody.renewable, true);
  assertFreshExpiry(previewBody.newExpiresAt);

  const response = await request('POST', `/${listingId}/renew?token=${token}`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'active');
  assertFreshExpiry(body.expires_at);
  assert.equal(properties[0].reminderSentForExpiresAt, null);
  // An early renewal keeps the stage, so it records no transition.
  assert.equal(transitions.length, 0);
});

test('AC19: a fresh renewal link renews once and shows a new expiry', async () => {
  const previousExpiry = new Date(Date.now() - DAY_MS);
  properties.push(
    makeProperty({
      _id: listingId,
      sellerId,
      stage: 'withdrawn',
      expires_at: previousExpiry,
      reminderSentForExpiresAt: previousExpiry,
      ...listingDetails,
    }),
  );
  const token = createRenewalToken(listingId);

  const preview = await request('GET', `/${listingId}/renew?token=${token}`);
  const previewBody = await preview.json();
  assert.equal(preview.status, 200);
  assert.equal(previewBody.renewable, true);
  assertFreshExpiry(previewBody.newExpiresAt);

  // Opening the page must not perform the transition.
  assert.equal(properties[0].stage, 'withdrawn');
  assert.equal(transitions.length, 0);

  const response = await request('POST', `/${listingId}/renew?token=${token}`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.property.stage, 'active');
  assertFreshExpiry(body.expires_at);
  assert.equal(properties[0].reminderSentForExpiresAt, null);
  assert.deepEqual(
    transitions.map((record) => [record.from, record.to, record.actor]),
    [['withdrawn', 'active', sellerId]],
  );

  const repeated = await request('POST', `/${listingId}/renew?token=${token}`);
  assert.equal(repeated.status, 409);
  assert.equal(transitions.length, 1);
});

test('public signup cannot create an admin account', async () => {
  const response = {
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await signup(
    {
      body: {
        name: 'Admin Account',
        userName: 'admin-account',
        email: 'admin@example.test',
        password: 'StrongPassword1!',
        role: 'admin',
      },
    },
    response,
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /buyer or seller/);
});
