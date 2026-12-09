import 'dotenv/config';
import mongoose from 'mongoose';
import Property from '../models/Property.js';
import User, { hashPassword } from '../models/User.js';
import SellerVerification from '../models/SellerVerification.js';

/**
 * Stage 7 demo data. Creates two demo agents (one approved, one not) and a
 * spread of Active listings plus exactly one listing in each non-Active
 * stage. Re-running replaces only this script's own listings.
 *
 * Run with:  cd Server && node scripts/seedSearchDemo.js
 */

const APPROVED_EMAIL = 'search-demo-approved@plotvista.test';
const UNVERIFIED_EMAIL = 'search-demo-unverified@plotvista.test';
const BUYER_EMAIL = 'search-demo-buyer@plotvista.test';
const DEMO_TAG = 'stage-7';
const PASSWORD = 'DemoListing1!';
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

// Photos are served from Client/public/properties, so the URLs work in dev and
// in the production build. The first file is the cover photo.
const gallery = (...files) =>
  files.map((file, index) => ({
    url: `/properties/${file}`,
    cardUrl: `/properties/${file}`,
    isCover: index === 0,
  }));

const activeListings = [
  {
    title: 'Marina Bay Apartment',
    description:
      'A bright two-bedroom apartment with floor-to-ceiling windows over the bay and a calm, minimal interior.',
    propertyType: 'apartment',
    listingMode: 'rent',
    rentAmount: 4500,
    rentPeriod: 'monthly',
    deposit: 9000,
    maintenance: 250,
    bedrooms: 2,
    bathrooms: 2,
    area: 1200,
    areaUnit: 'sqft',
    furnishing: 'furnished',
    amenities: ['pool', 'gym', 'parking', 'security'],
    address: '12 Marina Boulevard, Singapore',
    neighborhoodNotes:
      'Steps from the waterfront promenade, with morning ferries and quiet evenings.',
    photos: gallery(
      'apartment-living.jpg',
      'compact-apartment.jpg',
      'penthouse-skyline.jpg',
    ),
    views: 12,
    daysAgo: 2,
    verified: true,
  },
  {
    title: 'The Glass Penthouse',
    description:
      'A four-bedroom penthouse with a private terrace, a chef kitchen, and panoramic skyline views on three sides.',
    propertyType: 'penthouse',
    listingMode: 'sale',
    salePrice: 2500000,
    bedrooms: 4,
    bathrooms: 4,
    area: 3200,
    areaUnit: 'sqft',
    furnishing: 'semi-furnished',
    amenities: ['pool', 'security', 'elevator', 'balcony'],
    address: '88 Skyline Avenue, Mumbai',
    neighborhoodNotes:
      'Above the old mill district; the terrace looks over the city lights.',
    photos: gallery(
      'penthouse-skyline.jpg',
      'property-02.avif',
      'property-06.avif',
    ),
    views: 40,
    daysAgo: 10,
    verified: true,
  },
  {
    title: 'Willow Villa',
    description:
      'A generous five-bedroom villa with mature gardens, a long pool, and a separate guest wing.',
    propertyType: 'villa',
    listingMode: 'sale',
    salePrice: 1800000,
    bedrooms: 5,
    bathrooms: 5,
    area: 4800,
    areaUnit: 'sqft',
    furnishing: 'unfurnished',
    amenities: ['garden', 'pool', 'parking', 'cctv'],
    address: '7 Willow Lane, Pune',
    neighborhoodNotes:
      'A leafy lane within walking distance of the river and the old bridge.',
    photos: gallery(
      'property-01.avif',
      'property-03.avif',
      'property-04.avif',
    ),
    views: 3,
    daysAgo: 20,
    verified: true,
  },
  {
    title: 'Cedar House',
    description:
      'A warm three-bedroom family house with a wide porch and a remodelled kitchen.',
    propertyType: 'house',
    listingMode: 'rent',
    rentAmount: 3200,
    rentPeriod: 'monthly',
    deposit: 6400,
    maintenance: 120,
    bedrooms: 3,
    bathrooms: 2,
    area: 2100,
    areaUnit: 'sqft',
    furnishing: 'furnished',
    amenities: ['garden', 'parking', 'water-supply'],
    address: '41 Cedar Road, Austin',
    neighborhoodNotes:
      'A family street that closes for a weekend farmers market every Saturday.',
    photos: gallery(
      'property-04.avif',
      'property-05.avif',
      'property-01.avif',
    ),
    views: 22,
    daysAgo: 45,
    verified: true,
  },
  {
    title: 'Harbor Studio',
    description:
      'A compact studio with a built-in desk, ideal for a pied-a-terre near the old harbor.',
    propertyType: 'apartment',
    listingMode: 'rent',
    rentAmount: 1800,
    rentPeriod: 'monthly',
    deposit: 3600,
    bedrooms: 1,
    bathrooms: 1,
    area: 62,
    areaUnit: 'sqm',
    furnishing: 'semi-furnished',
    amenities: ['elevator', 'security'],
    address: '3 Harbor Street, Lisbon',
    neighborhoodNotes: 'Tram stops at the corner; bakeries open before sunrise.',
    photos: gallery('compact-apartment.jpg', 'apartment-living.jpg'),
    views: 5,
    daysAgo: 3,
    verified: false,
  },
  {
    title: 'Olive Grove Villa',
    description:
      'A four-bedroom villa set inside an olive grove, with a shaded terrace and a long summer pool.',
    propertyType: 'villa',
    listingMode: 'rent',
    rentAmount: 5200,
    rentPeriod: 'monthly',
    deposit: 10400,
    maintenance: 400,
    bedrooms: 4,
    bathrooms: 3,
    area: 3600,
    areaUnit: 'sqft',
    furnishing: 'furnished',
    amenities: ['pool', 'garden', 'balcony'],
    address: '19 Olive Grove, Marbella',
    neighborhoodNotes: 'Ten minutes from the coast road, far from the evening crowds.',
    photos: gallery(
      'property-03.avif',
      'property-06.avif',
      'property-02.avif',
    ),
    views: 31,
    daysAgo: 60,
    verified: true,
  },
  {
    title: 'Atlas Commercial Loft',
    description:
      'An open commercial floor with exposed services, a freight lift, and room for twenty desks.',
    propertyType: 'commercial',
    listingMode: 'sale',
    salePrice: 950000,
    bathrooms: 2,
    area: 2400,
    areaUnit: 'sqft',
    furnishing: 'unfurnished',
    amenities: ['parking', 'elevator', 'power-backup'],
    address: '5 Atlas Way, Berlin',
    neighborhoodNotes: 'In the old printing quarter, now full of studios and coffee bars.',
    photos: gallery('property-06.avif'),
    views: 8,
    daysAgo: 5,
    verified: true,
  },
  {
    title: 'Palm Court Apartment',
    description:
      'A two-bedroom apartment with herringbone parquet floors, a galley kitchen, and a shaded balcony.',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: 720000,
    bedrooms: 2,
    bathrooms: 2,
    area: 1100,
    areaUnit: 'sqft',
    furnishing: 'furnished',
    amenities: ['gym', 'pool', 'balcony'],
    address: '22 Palm Court, Dubai',
    neighborhoodNotes: 'A short walk to the metro and the palm-lined corniche.',
    photos: [],
    views: 18,
    daysAgo: 15,
    verified: true,
  },
  {
    title: 'Sunset Plot',
    description:
      'A cleared residential plot with a gentle slope and approved plans for a single family home.',
    propertyType: 'plot',
    listingMode: 'sale',
    salePrice: 300000,
    area: 9000,
    areaUnit: 'sqft',
    amenities: ['water-supply', 'security'],
    address: 'Plot 9, Sunset Ridge, Jaipur',
    neighborhoodNotes: 'Quiet ridge road with new builds on both sides.',
    photos: gallery('property-05.avif'),
    views: 2,
    daysAgo: 25,
    verified: true,
  },
  {
    title: 'Birch House',
    description:
      'A three-bedroom house with a study, a long garden, and off-street parking for two cars.',
    propertyType: 'house',
    listingMode: 'sale',
    salePrice: 640000,
    bedrooms: 3,
    bathrooms: 3,
    area: 2500,
    areaUnit: 'sqft',
    furnishing: 'semi-furnished',
    amenities: ['garden', 'cctv', 'parking'],
    address: '14 Birch Close, Reading',
    neighborhoodNotes: 'A cul-de-sac of similar houses, five minutes from the station.',
    photos: gallery('property-04.avif', 'property-05.avif'),
    views: 9,
    daysAgo: 35,
    verified: true,
  },
  {
    title: 'Copper Loft',
    description:
      'A two-bedroom loft with tall windows, a mezzanine sleeping area, and a shared roof terrace.',
    propertyType: 'apartment',
    listingMode: 'rent',
    rentAmount: 2600,
    rentPeriod: 'monthly',
    deposit: 5200,
    bedrooms: 2,
    bathrooms: 1,
    area: 980,
    areaUnit: 'sqft',
    furnishing: 'unfurnished',
    amenities: ['elevator', 'power-backup'],
    address: '6 Copper Lane, Toronto',
    neighborhoodNotes: 'Gallery district; the lane is closed to traffic on Sundays.',
    photos: gallery('apartment-living.jpg', 'compact-apartment.jpg'),
    views: 14,
    daysAgo: 8,
    verified: false,
  },
  {
    title: 'Lakeview Villa',
    description:
      'A six-bedroom villa on the lake with a boathouse, a heated pool, and staff quarters.',
    propertyType: 'villa',
    listingMode: 'sale',
    salePrice: 3200000,
    bedrooms: 6,
    bathrooms: 6,
    area: 6000,
    areaUnit: 'sqft',
    furnishing: 'furnished',
    amenities: ['pool', 'garden', 'security', 'cctv', 'balcony'],
    address: '2 Lakeview Drive, Geneva',
    neighborhoodNotes: 'Private lake access, with the mountains behind the house.',
    photos: gallery(
      'property-03.avif',
      'property-01.avif',
      'property-06.avif',
    ),
    views: 55,
    daysAgo: 1,
    verified: true,
  },
  {
    title: 'Maple Apartment',
    description:
      'A practical two-bedroom apartment with a west-facing living room and a separate storage room.',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: 480000,
    bedrooms: 2,
    bathrooms: 1,
    area: 900,
    areaUnit: 'sqft',
    furnishing: 'unfurnished',
    amenities: ['parking'],
    address: '9 Maple Street, Denver',
    neighborhoodNotes: 'Between two parks, with a grocery store on the corner.',
    photos: gallery('compact-apartment.jpg', 'property-06.avif'),
    views: 6,
    daysAgo: 12,
    verified: true,
  },
  {
    title: 'Quartz Penthouse',
    description:
      'A three-bedroom penthouse with a wraparound terrace, a private lift lobby, and a gym on the same floor.',
    propertyType: 'penthouse',
    listingMode: 'rent',
    rentAmount: 7000,
    rentPeriod: 'monthly',
    deposit: 14000,
    maintenance: 600,
    bedrooms: 3,
    bathrooms: 3,
    area: 2200,
    areaUnit: 'sqft',
    furnishing: 'furnished',
    amenities: ['pool', 'gym', 'elevator', 'balcony', 'security'],
    address: '30 Quartz Tower, New York',
    neighborhoodNotes: 'Above the park, with the tower concierge on the ground floor.',
    photos: gallery(
      'penthouse-skyline.jpg',
      'property-02.avif',
      'apartment-living.jpg',
    ),
    views: 27,
    daysAgo: 4,
    verified: true,
  },
];

// Exactly one listing per non-Active stage, each with a unique word ("Zephyr")
// so the demo can try to surface them by search text.
const hiddenListings = [
  {
    stage: 'draft',
    title: 'Zephyr Draft Apartment',
    listingMode: 'sale',
    salePrice: 500000,
    propertyType: 'apartment',
    amenities: ['pool'],
    area: 1000,
    bedrooms: 2,
    bathrooms: 2,
    furnishing: 'furnished',
  },
  {
    stage: 'pending_review',
    title: 'Zephyr Review Villa',
    listingMode: 'rent',
    rentAmount: 3000,
    propertyType: 'villa',
    amenities: ['garden', 'pool'],
    area: 3000,
    bedrooms: 4,
    bathrooms: 3,
    furnishing: 'semi-furnished',
  },
  {
    stage: 'withdrawn',
    title: 'Zephyr Withdrawn House',
    listingMode: 'sale',
    salePrice: 800000,
    propertyType: 'house',
    amenities: ['parking'],
    area: 2000,
    bedrooms: 3,
    bathrooms: 2,
    furnishing: 'unfurnished',
  },
  {
    stage: 'expired',
    title: 'Zephyr Expired Penthouse',
    listingMode: 'sale',
    salePrice: 1500000,
    propertyType: 'penthouse',
    amenities: ['balcony', 'elevator'],
    area: 2600,
    bedrooms: 3,
    bathrooms: 3,
    furnishing: 'furnished',
  },
  {
    stage: 'under_offer',
    title: 'Zephyr Offer Apartment',
    listingMode: 'sale',
    salePrice: 650000,
    propertyType: 'apartment',
    amenities: ['gym'],
    area: 1300,
    bedrooms: 2,
    bathrooms: 2,
    furnishing: 'unfurnished',
  },
  {
    stage: 'sold',
    title: 'Zephyr Sold Villa',
    listingMode: 'sale',
    salePrice: 2200000,
    propertyType: 'villa',
    amenities: ['pool', 'garden', 'cctv'],
    area: 4200,
    bedrooms: 5,
    bathrooms: 4,
    furnishing: 'furnished',
  },
  {
    stage: 'rented',
    title: 'Zephyr Rented House',
    listingMode: 'rent',
    rentAmount: 2100,
    propertyType: 'house',
    amenities: ['water-supply'],
    area: 1900,
    bedrooms: 3,
    bathrooms: 2,
    furnishing: 'semi-furnished',
  },
];

const ensureUser = async (email, name, userName, role) => {
  const existing = await User.findOne({ email });
  if (existing) return existing;

  return User.create({
    name,
    userName,
    email,
    password: await hashPassword(PASSWORD),
    role,
    isVerified: true,
  });
};

// City centres so demo listings render a marker on the detail-page map.
const CITY_COORDINATES = {
  singapore: [1.2809, 103.8505],
  mumbai: [19.076, 72.8777],
  pune: [18.5204, 73.8567],
  austin: [30.2672, -97.7431],
  lisbon: [38.7223, -9.1393],
  marbella: [36.5101, -4.8824],
  berlin: [52.52, 13.405],
  dubai: [25.2048, 55.2708],
  jaipur: [26.9124, 75.7873],
  reading: [51.4543, -0.9781],
  toronto: [43.6532, -79.3832],
  geneva: [46.2044, 6.1432],
  denver: [39.7392, -104.9903],
  'new york': [40.7128, -74.006],
};

const coordinatesFor = (address) => {
  const city = String(address || '')
    .split(',')
    .pop()
    .trim()
    .toLowerCase();
  return CITY_COORDINATES[city] || null;
};

const toDocument = (listing, sellerId) => {
  const price =
    listing.listingMode === 'sale' ? listing.salePrice : listing.rentAmount;

  return {
    sellerId,
    // Marks this script's own listings so a re-run can replace them even if
    // the demo accounts were recreated with new ids.
    typeSpecific: { demo: DEMO_TAG },
    stage: listing.stage || 'active',
    title: listing.title,
    description:
      listing.description ||
      `${listing.title} is a demo listing used to verify search visibility.`,
    propertyType: listing.propertyType,
    listingMode: listing.listingMode,
    listingType: listing.listingMode,
    salePrice: listing.salePrice ?? null,
    rentAmount: listing.rentAmount ?? null,
    rentPeriod: listing.rentPeriod ?? null,
    deposit: listing.deposit ?? null,
    maintenance: listing.maintenance ?? null,
    price,
    bedrooms: listing.bedrooms ?? undefined,
    bathrooms: listing.bathrooms ?? undefined,
    area: listing.area,
    areaUnit: listing.areaUnit || 'sqft',
    furnishing: listing.furnishing,
    amenities: listing.amenities || [],
    address: listing.address || `${listing.title} address`,
    location: listing.address || `${listing.title} address`,
    latitude: coordinatesFor(listing.address)?.[0] ?? null,
    longitude: coordinatesFor(listing.address)?.[1] ?? null,
    neighborhoodNotes: listing.neighborhoodNotes || null,
    photos: listing.photos || [],
    views: listing.views ?? 0,
    submittedAt: new Date(now - (listing.daysAgo ?? 5) * DAY),
    approvedAt:
      listing.stage === 'active' || listing.stage === undefined
        ? new Date(now - (listing.daysAgo ?? 5) * DAY)
        : null,
    approvedBy: sellerId,
    expires_at: new Date(now + 60 * DAY),
    expiresAt: new Date(now + 60 * DAY),
  };
};

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const approved = await ensureUser(
    APPROVED_EMAIL,
    'Search Demo Agent',
    'search-demo-agent',
    'seller',
  );
  const unverified = await ensureUser(
    UNVERIFIED_EMAIL,
    'Search Demo Unverified',
    'search-demo-unverified',
    'seller',
  );
  const buyer = await ensureUser(
    BUYER_EMAIL,
    'Search Demo Buyer',
    'search-demo-buyer',
    'buyer',
  );

  await SellerVerification.findOneAndUpdate(
    { userId: approved._id },
    {
      $set: {
        status: 'approved',
        isVerified: true,
        license: 'DEMO-LIC-0001',
        agencyName: 'Search Demo Realty',
        documentType: 'license',
        documentUrl: 'https://example.test/demo-license.pdf',
        documentPublicId: 'demo-license',
        verifiedAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  await SellerVerification.deleteOne({ userId: unverified._id });

  const removed = await Property.deleteMany({
    'typeSpecific.demo': DEMO_TAG,
  });

  const documents = [
    ...activeListings.map((listing) =>
      toDocument(
        { ...listing, stage: 'active' },
        listing.verified ? approved._id : unverified._id,
      ),
    ),
    ...hiddenListings.map((listing) =>
      toDocument(listing, approved._id),
    ),
  ];

  await Property.insertMany(documents);

  const counts = await Property.aggregate([
    { $match: { sellerId: { $in: [approved._id, unverified._id] } } },
    { $group: { _id: '$stage', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  console.log('removed previous demo listings:', removed.deletedCount);
  console.log('inserted:', documents.length);
  console.log(
    'stages:',
    counts.map((row) => `${row._id}=${row.count}`).join(' '),
  );
  console.log('buyer login:', BUYER_EMAIL, '/', PASSWORD);
  console.log('seller login:', APPROVED_EMAIL, '/', PASSWORD);

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
