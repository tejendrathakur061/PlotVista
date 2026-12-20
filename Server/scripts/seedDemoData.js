import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';
import Property from '../models/Property.js';
import User, { hashPassword } from '../models/User.js';
import Inquiry from '../models/Inquiry.js';
import Message from '../models/Message.js';
import Appointment from '../models/Appointment.js';
import Review from '../models/Review.js';
import SavedListing from '../models/SavedListing.js';
import Offer from '../models/Offer.js';
import Deal from '../models/Deal.js';

const PASSWORD = 'DemoListing1!';
const BUYER_EMAIL = 'search-demo-buyer@plotvista.test';
const SELLER_EMAIL = 'search-demo-approved@plotvista.test';

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const buyer = await User.findOne({ email: BUYER_EMAIL });
  const seller = await User.findOne({ email: SELLER_EMAIL });
  if (!buyer || !seller) {
    throw new Error('Run seedSearchDemo.js first to create demo users.');
  }

  const listings = await Property.find({ stage: 'active' }).limit(5).lean();
  if (listings.length < 3) throw new Error('Not enough active listings.');
  const [l1, l2, l3] = listings;

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  // Saved listings for buyer
  await SavedListing.deleteMany({ userId: buyer._id });
  for (const l of [l1, l2, l3]) {
    await SavedListing.create({ userId: buyer._id, listingId: l._id, savedAt: new Date(now - day) });
  }

  // Inquiry + messages
  await Inquiry.deleteMany({ buyerId: buyer._id, agentId: seller._id });
  const inquiry = await Inquiry.create({
    listingId: l1._id,
    buyerId: buyer._id,
    agentId: seller._id,
    status: 'open',
    lastMessageAt: new Date(now),
    leadStatus: 'contacted',
  });
  await Message.deleteMany({ threadId: inquiry._id });
  await Message.create([
    { threadId: inquiry._id, senderId: buyer._id, body: 'Hi, is this property still available?', createdAt: new Date(now - 2 * day) },
    { threadId: inquiry._id, senderId: seller._id, body: 'Yes, it is. Would you like to schedule a viewing?', createdAt: new Date(now - day) },
    { threadId: inquiry._id, senderId: buyer._id, body: 'Yes, this weekend works for me.', createdAt: new Date(now - 12 * 60 * 60 * 1000) },
  ]);

  // Appointments
  await Appointment.deleteMany({ buyerId: buyer._id, agentId: seller._id });
  const completedAppt = await Appointment.create({
    listingId: l2._id,
    buyerId: buyer._id,
    agentId: seller._id,
    status: 'completed',
    scheduledAt: new Date(now - 7 * day),
    durationMinutes: 30,
    mode: 'in_person',
    location: l2.address,
    requestedAt: new Date(now - 10 * day),
    confirmedAt: new Date(now - 9 * day),
    completedAt: new Date(now - 7 * day),
    inquiryId: inquiry._id,
  });
  const pendingAppt = await Appointment.create({
    listingId: l1._id,
    buyerId: buyer._id,
    agentId: seller._id,
    status: 'requested',
    scheduledAt: new Date(now + 3 * day),
    durationMinutes: 45,
    mode: 'virtual',
    location: 'Video call',
    requestedAt: new Date(now - day),
    inquiryId: inquiry._id,
  });

  // Review (requires completed appointment)
  await Review.deleteMany({ reviewerId: buyer._id });
  await Review.create({
    appointmentId: completedAppt._id,
    listingId: l2._id,
    agentId: seller._id,
    reviewerId: buyer._id,
    rating: 5,
    body: 'Excellent property and a very responsive agent. The viewing was well organized.',
    status: 'published',
  });

  // Offer (pending)
  await Offer.deleteMany({ buyerId: buyer._id, agentId: seller._id });
  const pendingOffer = await Offer.create({
    listingId: l1._id,
    buyerId: buyer._id,
    agentId: seller._id,
    offerAmount: (l1.salePrice || l1.rentAmount || 100000) * 0.95,
    currency: 'USD',
    conditions: 'Subject to financing approval.',
    validityUntil: new Date(now + 7 * day),
    status: 'pending',
  });

  // Accepted offer + deal
  const acceptedOffer = await Offer.create({
    listingId: l3._id,
    buyerId: buyer._id,
    agentId: seller._id,
    offerAmount: l3.salePrice || l3.rentAmount || 500000,
    currency: 'USD',
    conditions: 'As-is condition.',
    validityUntil: new Date(now + 14 * day),
    status: 'accepted',
    respondedAt: new Date(now - 2 * day),
  });
  await Deal.deleteMany({ buyerId: buyer._id, agentId: seller._id });
  const dealMode = l3.listingMode === 'rent' ? 'rent' : 'sale';
  await Deal.create({
    offerId: acceptedOffer._id,
    listingId: l3._id,
    buyerId: buyer._id,
    agentId: seller._id,
    listingMode: dealMode,
    dealAmount: acceptedOffer.offerAmount,
    currency: 'USD',
    status: 'documents_pending',
    ...(dealMode === 'rent'
      ? { rentStartDate: new Date(now + 14 * day), depositAmount: acceptedOffer.offerAmount * 0.2, noticePeriodDays: 30 }
      : { handoverDate: new Date(now + 30 * day) }),
  });

  console.log('Seeded demo data:');
  console.log('  saved listings: 3');
  console.log('  inquiry:', inquiry._id.toString());
  console.log('  appointments: completed + requested');
  console.log('  review: 1');
  console.log('  offers: pending + accepted');
  console.log('  deal: documents_pending');
  console.log('  buyer login:', BUYER_EMAIL, '/', PASSWORD);
  console.log('  seller login:', SELLER_EMAIL, '/', PASSWORD);

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});