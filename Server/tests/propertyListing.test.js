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

const listingDetails = {
  title: 'Coastal home',
  description: 'A thoughtfully designed home by the coast.',
  propertyType: 'house',
  listingType: 'sale',
  agentName: 'Alex Agent',
  price: 2500000,
  location: 'Malibu',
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
          Object.entries(query).every(
            ([field, value]) => property[field] === value,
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
    listingDetails,
  );
  const createdBody = await createdResponse.json();
  assert.equal(createdResponse.status, 201);
  assert.equal(createdBody.property.stage, 'draft');

  const submitResponse = await request(
    'POST',
    `/${listingId}/submit`,
    { ...listingDetails, title: 'Updated coastal home' },
  );
  const submitBody = await submitResponse.json();

  assert.equal(submitResponse.status, 200);
  assert.equal(submitBody.property.stage, 'pending_review');
  assert.equal(submitBody.property.title, 'Updated coastal home');
  assert.ok(submitBody.property.submittedAt);
  assert.equal(submitBody.property.approvedAt, null);
  assert.equal(submitBody.property.approvedBy, null);
  assert.equal(submitBody.property.rejectionReason, null);

  const repeatedSubmit = await request(
    'POST',
    `/${listingId}/submit`,
    listingDetails,
  );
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
    sellerId,
    stage: 'draft',
    title: 'Stage 4 home',
    description: '',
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
  assert.match(body.message, /sale price/);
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

test('a verified seller can submit when the legacy status field is pending', async () => {
  sellerVerification = { status: 'pending', isVerified: true };
  const draft = makeProperty({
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

test('seller can withdraw an owned listing and cannot withdraw a draft again', async () => {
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
  assert.equal(body.property.stage, 'draft');
  assert.equal(body.property.submittedAt, null);
  assert.equal(body.property.approvedAt, null);
  assert.equal(body.property.approvedBy, null);
  assert.equal(body.property.rejectionReason, null);
  assert.equal(body.property.expiresAt, null);

  const repeatedResponse = await request('POST', `/${listingId}/withdraw`);
  assert.equal(repeatedResponse.status, 409);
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
