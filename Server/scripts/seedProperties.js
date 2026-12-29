/**
 * Seed realistic listings for development and demos.
 *
 * Usage (run from the Server folder):
 *   npm run seed:properties
 *
 * The script is safe to run again: agent accounts are matched by email, and
 * listings are matched by owner + title, so existing seed listings are updated
 * in place and keep their ids. Listings owned by other accounts are untouched.
 */
import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';
import User, { hashPassword } from '../models/User.js';
import Property from '../models/Property.js';
import SellerVerification from '../models/SellerVerification.js';
import { calculateCompleteness } from '../services/completeness.js';

// ---------------------------------------------------------------------------
// Photo library (Unsplash, free to use). Each entry: [id, caption].
// ---------------------------------------------------------------------------
const PHOTOS = {
  poolVilla: ['1600596542815-ffad4c1539a9', 'Pool and terrace'],
  craftsmanDusk: ['1568605114967-8130f3a36994', 'Front elevation at dusk'],
  timberHouse: ['1600585154340-be6161a56a0c', 'Timber-clad house and lawn'],
  whiteBrownHouse: ['1600047509358-9dc75507daeb', 'Front lawn'],
  colonialPool: ['1564013799919-ab600027ffc6', 'Pool and garden'],
  poolsideLounge: ['1600573472550-8090b5e0745e', 'Poolside lounge'],
  housePoolDay: ['1582268611958-ebfd161ef9cf', 'House and pool'],
  livingWoodWall: ['1600607687939-ce8a6c25118c', 'Living room'],
  loungeStairs: ['1600566753086-00f18fb6b3ea', 'Lounge and staircase'],
  galleryWall: ['1600210492486-724fe5c67fb0', 'Living room with gallery wall'],
  diningArea: ['1600607687920-4e2a09cf159d', 'Dining area'],
  modernFacade: ['1600573472592-401b489a3cdc', 'Modern facade'],
  darkBuilding: ['1600585154526-990dced4db0d', 'Building at dusk'],
  bathroom: ['1600566752355-35792bedcfea', 'Bathroom with tub'],
  brightLiving: ['1616486338812-3dadae4b4ace', 'Living room'],
  greyLiving: ['1600121848594-d8644e57abab', 'Seating area'],
  houseLawnTree: ['1600607688969-a5bfcd646154', 'House and lawn'],
  studyArea: ['1493809842364-78817add7ffb', 'Study and seating area'],
  sunroom: ['1502672260266-1c1ef2d93688', 'Sunroom'],
  bayLiving: ['1560448204-e02f11c3d0e2', 'Living room with bay windows'],
  diningKitchen: ['1522708323590-d24dbb6b0267', 'Dining and kitchen'],
  tealLiving: ['1554995207-c18c203602cb', 'Living room'],
  kitchenIsland: ['1600585152220-90363fe7e115', 'Kitchen with island'],
  entranceDusk: ['1600566753376-12c8ab7fb75b', 'Entrance at dusk'],
  lawnDusk: ['1600585153490-76fb20a32601', 'Front lawn at dusk'],
  staircase: ['1502005229762-cf1b2da7c5d6', 'Staircase'],
  brickDusk: ['1449844908441-8829872d2607', 'House at dusk'],
  townhouses: ['1523217582562-09d0def993a6', 'Building exterior'],
  diningRoom: ['1560185007-cde436f6a4d0', 'Dining area'],
  bedroomGrey: ['1560185893-a55cbc8c57e8', 'Bedroom'],
  openLiving: ['1560185127-6ed189bf02f4', 'Living and dining'],
  brickGarage: ['1605276374104-dee2a0ed3cd6', 'Front elevation'],
  glassLiving: ['1600585154084-4e5fe7c39198', 'Open-plan living room'],
  brickLawn: ['1598228723793-52759bba239c', 'House and front lawn'],
  brightLounge: ['1567767292278-a4f21aa2d36e', 'Living room'],
  bohoLiving: ['1615529182904-14819c35db37', 'Living room'],
  bohoBedroom: ['1615874959474-d609969a20ed', 'Bedroom'],
  neutralLiving: ['1600210491369-e753d80a41f3', 'Living room'],
  houseDusk: ['1600585154363-67eb9e2e2099', 'House exterior at dusk'],
  fieldSunset: ['1500382017468-9049fed747ef', 'Open land at sunset'],
  houseSuburb: ['1592595896551-12b371d546d5', 'House and lawn'],
  farmLand: ['1560493676-04071c5f467b', 'Farm land'],
  aerial: ['1524813686514-a57563d77965', 'Aerial neighbourhood view'],
  officeCorridor: ['1497366216548-37526070297c', 'Office corridor'],
  officeFloor: ['1497366754035-f200968a6e72', 'Office floor'],
  officeTower: ['1554469384-e58fac16e23a', 'Office tower'],
  officeLounge: ['1524758631624-e2822e304c36', 'Lounge area'],
  apartmentBuilding: ['1545324418-cc1a3fa10c00', 'Apartment building'],
  bedroomWhite: ['1512918728675-ed5a9ecdebfd', 'Bedroom'],
  bedroomTeal: ['1560448204-603b3fc33ddc', 'Bedroom'],
  bedroomWarm: ['1600566753051-f0b89df2dd90', 'Bedroom'],
  fireplaceLiving: ['1521782462922-9318be1cfd04', 'Living room with fireplace'],
};

const unsplash = (id, params) =>
  `https://images.unsplash.com/photo-${id}?${params}`;

const toPhoto = ([id, caption], index, count) => ({
  category: 'photo',
  url: unsplash(id, 'auto=format&fit=crop&w=1600&q=80'),
  cardUrl: unsplash(id, 'auto=format&fit=crop&w=800&h=600&q=75'),
  thumbnailUrl: unsplash(id, 'auto=format&fit=crop&w=400&h=300&q=70'),
  webpUrl: unsplash(id, 'auto=format&fit=crop&w=1200&q=75&fm=webp'),
  caption,
  sortOrder: index,
  isCover: index === 0,
});

// ---------------------------------------------------------------------------
// Agents. These names match the advisors shown on the public Advisors page.
// ---------------------------------------------------------------------------
const AGENTS = [
  {
    name: 'Anika Rao',
    userName: 'anikarao',
    email: 'anika.rao@example.com',
    avatarUrl: 'https://i.pravatar.cc/160?img=32',
    license: 'A51900012345',
    agencyName: 'Rao & Co. Realty',
    documentType: 'license',
  },
  {
    name: 'Daniel Lee',
    userName: 'daniellee',
    email: 'daniel.lee@example.com',
    avatarUrl: 'https://i.pravatar.cc/160?img=12',
    license: 'PRM/KA/RERA/1251/446/AG/230412/005812',
    agencyName: 'Lee Estates',
    documentType: 'agency_registration',
  },
  {
    name: 'Priya Nair',
    userName: 'priyanair',
    email: 'priya.nair@example.com',
    avatarUrl: 'https://i.pravatar.cc/160?img=47',
    license: 'RC/REP/HARERA/GGM/2021/612',
    agencyName: 'Nair Homes',
    documentType: 'license',
  },
  {
    name: 'Marcus Silva',
    userName: 'marcussilva',
    email: 'marcus.silva@example.com',
    avatarUrl: 'https://i.pravatar.cc/160?img=15',
    license: 'TX-SL-0784231',
    agencyName: 'Silva Property Group',
    documentType: 'license',
  },
];

// ---------------------------------------------------------------------------
// Listings. `daysAgo` spreads the publish dates so the "newest" sort and
// "listed on" labels look natural.
// ---------------------------------------------------------------------------
const LISTINGS = [
  {
    agent: 'anika.rao@example.com',
    title: 'Sea-Facing 4 BHK Apartment in Worli',
    description:
      'A 4 BHK apartment on the 18th floor of Samudra Mahal with unobstructed views of the Arabian Sea and the Bandra-Worli Sea Link. The flat has four bedrooms with attached baths, a separate study, a large living and dining area, and a balcony along the sea-facing side. The building has 24-hour security, covered parking, a gym, a swimming pool and full power backup. The apartment is semi-furnished with wardrobes, a modular kitchen and split ACs in every room.',
    neighborhoodNotes:
      'Dr Annie Besant Road is a short walk from the Worli sea face promenade, with schools, hospitals and restaurants close by. Lower Parel and BKC are 15 to 25 minutes away by car outside peak hours.',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: 97500000,
    currency: 'INR',
    bedrooms: 4,
    bathrooms: 5,
    area: 4250,
    furnishing: 'semi-furnished',
    amenities: [
      'pool',
      'gym',
      'parking',
      'security',
      'elevator',
      'balcony',
      'power-backup',
      'cctv',
    ],
    typeSpecific: {
      floorNumber: 18,
      totalFloors: 30,
      buildingName: 'Samudra Mahal',
      balcony: true,
    },
    address: '1802, Samudra Mahal, Dr Annie Besant Road, Worli, Mumbai 400018',
    location: 'Worli, Mumbai, Maharashtra',
    latitude: 19.0176,
    longitude: 72.817,
    photos: [
      'apartmentBuilding',
      'livingWoodWall',
      'kitchenIsland',
      'bedroomGrey',
      'bathroom',
      'poolsideLounge',
    ],
    views: 842,
    daysAgo: 26,
  },
  {
    agent: 'anika.rao@example.com',
    title: '2 BHK Rental Flat in Bandra West',
    description:
      'A bright 2 BHK flat on Pali Hill with a balcony facing the internal garden. The flat has a living room, a dining area, two bedrooms with wardrobes and two bathrooms. It is semi-furnished and comes with a modular kitchen, chimney and ACs in both bedrooms. The society has a lift, 24-hour security and covered parking.',
    neighborhoodNotes:
      'Pali Hill is a quiet residential area in Bandra West, close to the Carter Road promenade, cafes on Pali Naka and Bandra station.',
    propertyType: 'apartment',
    listingMode: 'rent',
    rentAmount: 85000,
    deposit: 170000,
    maintenance: 4500,
    rentPeriod: 'monthly',
    currency: 'INR',
    bedrooms: 2,
    bathrooms: 2,
    area: 1050,
    furnishing: 'semi-furnished',
    amenities: [
      'elevator',
      'security',
      'parking',
      'balcony',
      'water-supply',
      'cctv',
    ],
    typeSpecific: {
      floorNumber: 7,
      totalFloors: 12,
      buildingName: 'Pali Terrace',
      balcony: true,
    },
    address: '701, Pali Terrace, Pali Hill Road, Bandra West, Mumbai 400050',
    location: 'Bandra West, Mumbai, Maharashtra',
    latitude: 19.064,
    longitude: 72.829,
    photos: [
      'townhouses',
      'brightLounge',
      'bohoBedroom',
      'kitchenIsland',
      'bathroom',
    ],
    views: 517,
    daysAgo: 9,
  },
  {
    agent: 'anika.rao@example.com',
    title: 'Grade-A Office Floor in Lower Parel',
    description:
      'A 3,200 sq ft office floor on the 11th floor of Peninsula Business Park with a reception area, two cabins, an open work area for 45 desks, a conference room and a pantry. The unit comes with two car parking spaces and has a fire safety system, central AC and power backup. The building is next to Lower Parel station.',
    neighborhoodNotes:
      'Peninsula Business Park is a corporate campus on Senapati Bapat Marg, with direct access to the Lower Parel flyover, Phoenix Palladium, banks and restaurants.',
    propertyType: 'commercial',
    listingMode: 'rent',
    rentAmount: 550000,
    deposit: 1650000,
    maintenance: 18000,
    rentPeriod: 'monthly',
    currency: 'INR',
    area: 3200,
    furnishing: 'unfurnished',
    amenities: ['elevator', 'parking', 'security', 'cctv', 'power-backup'],
    typeSpecific: { commercialUse: 'office', floor: 11, parkingSpaces: 2 },
    address:
      '1102, Peninsula Business Park, Senapati Bapat Marg, Lower Parel, Mumbai 400013',
    location: 'Lower Parel, Mumbai, Maharashtra',
    latitude: 18.995,
    longitude: 72.825,
    photos: ['officeCorridor', 'officeFloor', 'officeLounge', 'officeTower'],
    views: 236,
    daysAgo: 18,
  },
  {
    agent: 'daniel.lee@example.com',
    title: '3 BHK Apartment in Indiranagar',
    description:
      'A 3 BHK apartment in a nine-floor building on 100 Feet Road. The flat has a living room with a balcony, a dining area, a modular kitchen and three bedrooms. The society has a swimming pool, gym, children\u2019s play area, covered parking and power backup. The property is semi-furnished with wardrobes in all bedrooms.',
    neighborhoodNotes:
      'Close to Indiranagar metro station, the restaurants on 12th Main and CMH Road. Several offices on Old Airport Road and MG Road are a short drive away.',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: 23500000,
    currency: 'INR',
    bedrooms: 3,
    bathrooms: 3,
    area: 1850,
    furnishing: 'semi-furnished',
    amenities: [
      'pool',
      'gym',
      'parking',
      'security',
      'elevator',
      'balcony',
      'power-backup',
      'cctv',
    ],
    typeSpecific: {
      floorNumber: 5,
      totalFloors: 9,
      buildingName: 'Prestige Willow',
      balcony: true,
    },
    address:
      '502, Prestige Willow, 100 Feet Road, Indiranagar, Bengaluru 560038',
    location: 'Indiranagar, Bengaluru, Karnataka',
    latitude: 12.9784,
    longitude: 77.6408,
    photos: [
      'modernFacade',
      'bayLiving',
      'kitchenIsland',
      'bedroomTeal',
      'bathroom',
    ],
    views: 689,
    daysAgo: 21,
  },
  {
    agent: 'daniel.lee@example.com',
    title: '4 BHK Garden Villa in Whitefield',
    description:
      'A 4 BHK villa on a 1,800 sq ft garden plot in a gated community on Varthur Main Road. The house has a living room that opens to the garden, a dining area, a modular kitchen and four bedrooms with attached baths. There is a private swimming pool, two covered parking spaces and a small utility yard. The villa is furnished and ready to move into.',
    neighborhoodNotes:
      'The community is close to ITPL, Whitefield Main Road and the metro line under construction. Schools, supermarkets and hospitals are within a 10-minute drive.',
    propertyType: 'villa',
    listingMode: 'sale',
    salePrice: 46500000,
    currency: 'INR',
    bedrooms: 4,
    bathrooms: 4,
    area: 3400,
    furnishing: 'furnished',
    amenities: [
      'pool',
      'garden',
      'parking',
      'security',
      'balcony',
      'power-backup',
      'water-supply',
      'cctv',
    ],
    typeSpecific: { floors: 2, privatePool: true, gardenArea: 1800 },
    address: '42, Varthur Main Road, Whitefield, Bengaluru 560066',
    location: 'Whitefield, Bengaluru, Karnataka',
    latitude: 12.9698,
    longitude: 77.7499,
    photos: [
      'timberHouse',
      'poolVilla',
      'livingWoodWall',
      'galleryWall',
      'kitchenIsland',
      'bathroom',
    ],
    views: 973,
    daysAgo: 34,
  },
  {
    agent: 'daniel.lee@example.com',
    title: 'Independent 3 BHK House for Rent in Koramangala',
    description:
      'A 3 BHK independent house on a 2,400 sq ft plot in 5th Block with parking for two cars. The ground floor has the living room, kitchen and one bedroom, and the first floor has two bedrooms and a terrace. The house has a small front garden, borewell and Cauvery water connection, and power backup.',
    neighborhoodNotes:
      '5th Block is close to Forum Mall, Sony World Signal and the restaurants on 80 Feet Road. The house is on a quiet residential street with easy access to Hosur Road.',
    propertyType: 'house',
    listingMode: 'rent',
    rentAmount: 115000,
    deposit: 300000,
    rentPeriod: 'monthly',
    currency: 'INR',
    bedrooms: 3,
    bathrooms: 3,
    area: 2100,
    furnishing: 'semi-furnished',
    amenities: [
      'parking',
      'garden',
      'security',
      'power-backup',
      'water-supply',
    ],
    typeSpecific: { floors: 2, lotSize: 2400, parkingSpaces: 2 },
    address: '118, 5th Block, Koramangala, Bengaluru 560095',
    location: 'Koramangala, Bengaluru, Karnataka',
    latitude: 12.9352,
    longitude: 77.6245,
    photos: [
      'whiteBrownHouse',
      'glassLiving',
      'diningRoom',
      'staircase',
      'neutralLiving',
    ],
    views: 431,
    daysAgo: 6,
  },
  {
    agent: 'priya.nair@example.com',
    title: 'Premium 4 BHK Apartment on Golf Course Road',
    description:
      'A 4 BHK apartment on the 22nd floor with a view of the Delhi skyline. The flat has a large living room, dining area, modular kitchen, utility area and four bedrooms with attached bathrooms. It is semi-furnished with wardrobes, and comes with two covered parking spaces. The tower has a clubhouse, swimming pool, gym, indoor games room and 24-hour security.',
    neighborhoodNotes:
      'The Camellias is on Golf Course Road, minutes from Golf Course Road metro station, DLF Galleria and leading schools and hospitals in Sector 42.',
    propertyType: 'apartment',
    listingMode: 'sale',
    salePrice: 58000000,
    currency: 'INR',
    bedrooms: 4,
    bathrooms: 4,
    area: 3150,
    furnishing: 'semi-furnished',
    amenities: [
      'pool',
      'gym',
      'parking',
      'security',
      'elevator',
      'balcony',
      'power-backup',
      'cctv',
      'water-supply',
    ],
    typeSpecific: {
      floorNumber: 22,
      totalFloors: 38,
      buildingName: 'The Camellias',
      balcony: true,
    },
    address:
      '2204, The Camellias, Golf Course Road, Sector 42, Gurugram 122002',
    location: 'Golf Course Road, Gurugram, Haryana',
    latitude: 28.447,
    longitude: 77.099,
    photos: [
      'darkBuilding',
      'bayLiving',
      'staircase',
      'openLiving',
      'bedroomWarm',
      'bathroom',
    ],
    views: 758,
    daysAgo: 41,
  },
  {
    agent: 'priya.nair@example.com',
    title: '4 BHK Penthouse with Terrace in Sector 54',
    description:
      'A 4 BHK penthouse on the top floor with a private terrace of about 1,200 sq ft and a plunge pool. The unit has a double-height living room, dining area, modular kitchen, four bedrooms and a small office space. It is fully furnished and comes with two covered parking spaces, a lift opening into the lobby and 24-hour security.',
    neighborhoodNotes:
      'Sector 54 is a short drive from Golf Course Road and Golf Course Extension Road. The Rapid Metro station, markets in Sector 56 and popular schools are close by.',
    propertyType: 'penthouse',
    listingMode: 'rent',
    rentAmount: 210000,
    deposit: 630000,
    maintenance: 12000,
    rentPeriod: 'monthly',
    currency: 'INR',
    bedrooms: 4,
    bathrooms: 4,
    area: 4100,
    furnishing: 'furnished',
    amenities: [
      'pool',
      'gym',
      'parking',
      'security',
      'elevator',
      'balcony',
      'power-backup',
      'cctv',
    ],
    typeSpecific: {},
    address: 'PH-2, Palm Terraces, Sector 54, Gurugram 122011',
    location: 'Golf Course Road, Gurugram, Haryana',
    latitude: 28.439,
    longitude: 77.102,
    photos: [
      'housePoolDay',
      'poolsideLounge',
      'loungeStairs',
      'brightLiving',
      'galleryWall',
      'bathroom',
    ],
    views: 612,
    daysAgo: 12,
  },
  {
    agent: 'priya.nair@example.com',
    title: 'Residential Plot in Sector 48, Sohna Road',
    description:
      'A 2,700 sq ft residential plot measuring 45 x 60 ft on a 60 ft wide road in Sector 48. The plot is level, has a boundary wall on three sides and is ready for construction. Water and electricity lines are connected at the site.',
    neighborhoodNotes:
      'Sector 48 is part of the Sohna Road corridor, close to the Southern Peripheral Road and the Delhi-Mumbai expressway link. Schools, hospitals and markets are along Sohna Road.',
    propertyType: 'plot',
    listingMode: 'sale',
    salePrice: 18500000,
    currency: 'INR',
    area: 2700,
    furnishing: 'unfurnished',
    amenities: ['water-supply', 'power-backup', 'security'],
    typeSpecific: {
      zoning: 'residential',
      plotDimensions: '45 x 60 ft',
      roadAccess: true,
    },
    address: 'Plot 14, Sector 48, Sohna Road, Gurugram 122018',
    location: 'Sohna Road, Gurugram, Haryana',
    latitude: 28.412,
    longitude: 77.04,
    photos: ['farmLand', 'fieldSunset', 'aerial'],
    views: 304,
    daysAgo: 15,
  },
  {
    agent: 'marcus.silva@example.com',
    title: 'Craftsman Family Home in Travis Heights',
    description:
      'A 1936 Craftsman home on Kenwood Avenue with 4 bedrooms and 3 bathrooms across two floors. The house has original hardwood floors, a covered front porch, a living room with a brick fireplace and a separate dining room. The kitchen was updated in 2021 with new cabinets and appliances. There is a detached two-car garage and a mature pecan tree in the back yard.',
    neighborhoodNotes:
      'Travis Heights is one of the oldest neighbourhoods in South Austin, a short walk from South Congress Avenue. Downtown Austin is about 10 minutes away by car.',
    propertyType: 'house',
    listingMode: 'sale',
    salePrice: 895000,
    currency: 'USD',
    bedrooms: 4,
    bathrooms: 3,
    area: 2850,
    furnishing: 'unfurnished',
    amenities: [
      'parking',
      'garden',
      'security',
      'water-supply',
      'power-backup',
      'balcony',
    ],
    typeSpecific: { floors: 2, lotSize: 7200, parkingSpaces: 2 },
    address: '1408 Kenwood Avenue, Austin, TX 78704',
    location: 'Travis Heights, Austin, Texas',
    latitude: 30.244,
    longitude: -97.743,
    photos: [
      'craftsmanDusk',
      'diningRoom',
      'fireplaceLiving',
      'bedroomGrey',
      'bathroom',
    ],
    views: 566,
    daysAgo: 29,
  },
  {
    agent: 'marcus.silva@example.com',
    title: 'Renovated Bungalow for Rent in Mueller',
    description:
      'A renovated 3 bedroom, 2 bathroom bungalow on Zach Scott Street with an open living and dining area, a wood-burning fireplace and a kitchen with a granite island. The house has a fenced back yard, a covered porch and parking for two cars in the driveway. It is a short walk to Mueller Lake Park and the Sunday farmers market.',
    neighborhoodNotes:
      'Mueller is a planned neighbourhood on the site of the former Robert Mueller Airport, with parks, shops, restaurants and a farmers market. The University of Texas and downtown are about 15 minutes away.',
    propertyType: 'house',
    listingMode: 'rent',
    rentAmount: 3650,
    deposit: 3650,
    rentPeriod: 'monthly',
    currency: 'USD',
    bedrooms: 3,
    bathrooms: 2,
    area: 1950,
    furnishing: 'unfurnished',
    amenities: [
      'parking',
      'garden',
      'security',
      'water-supply',
      'power-backup',
    ],
    typeSpecific: { floors: 1, lotSize: 5800, parkingSpaces: 2 },
    address: '2104 Zach Scott Street, Austin, TX 78723',
    location: 'Mueller, Austin, Texas',
    latitude: 30.298,
    longitude: -97.706,
    photos: [
      'brickLawn',
      'fireplaceLiving',
      'kitchenIsland',
      'bohoLiving',
      'bohoBedroom',
    ],
    views: 289,
    daysAgo: 4,
  },
  {
    agent: 'marcus.silva@example.com',
    title: 'Single-Storey Home in Circle C Ranch',
    description:
      'A single-storey 3 bedroom, 2 bathroom home on a corner lot in Circle C Ranch. The house has an open kitchen and family room with vaulted ceilings, a separate dining area, a covered patio and a fenced back yard. Recent updates include a new roof in 2022 and a tankless water heater. The home is zoned for Kiker Elementary.',
    neighborhoodNotes:
      'Circle C Ranch has community pools, hike-and-bike trails, parks and a golf club. The house is close to Escarpment Boulevard and Mopac, with easy access to downtown Austin.',
    propertyType: 'house',
    listingMode: 'sale',
    salePrice: 615000,
    currency: 'USD',
    bedrooms: 3,
    bathrooms: 2,
    area: 2100,
    furnishing: 'unfurnished',
    amenities: [
      'parking',
      'garden',
      'security',
      'water-supply',
      'power-backup',
    ],
    typeSpecific: { floors: 1, lotSize: 6100, parkingSpaces: 2 },
    address: '5501 Back Bay Lane, Austin, TX 78739',
    location: 'Circle C Ranch, Austin, Texas',
    latitude: 30.197,
    longitude: -97.864,
    photos: [
      'brickGarage',
      'glassLiving',
      'kitchenIsland',
      'diningRoom',
      'bedroomWarm',
    ],
    views: 342,
    daysAgo: 38,
  },
];

// ---------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);

const admin = await User.findOne({ email: 'admin@plotvista.com' })
  .select('_id')
  .lean();

// 1. Agents and their approved verification records.
// Demo sellers get a known password so the seller side can be tested.
const DEMO_SELLER_PASSWORD = 'SellerPass123!';
const demoPasswordHash = await hashPassword(DEMO_SELLER_PASSWORD);
const agentIds = {};
for (const agent of AGENTS) {
  let user = await User.findOne({ email: agent.email }).select('+password');
  if (!user) {
    user = new User({
      name: agent.name,
      userName: agent.userName,
      email: agent.email,
      password: demoPasswordHash,
      role: 'seller',
      authProvider: 'password',
      avatarUrl: agent.avatarUrl,
      isVerified: true,
      accountStatus: 'active',
    });
  } else {
    user.name = agent.name;
    user.role = 'seller';
    user.avatarUrl = agent.avatarUrl;
    user.isVerified = true;
    if (!user.password) {
      user.password = demoPasswordHash;
    }
  }
  await user.save();
  agentIds[agent.email] = user._id;

  const verifiedAt = new Date(now - 120 * DAY);
  await SellerVerification.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        license: agent.license,
        agencyName: agent.agencyName,
        documentType: agent.documentType,
        documentUrl:
          'https://placehold.co/800x1100/png?text=Seed+Agent+Document',
        documentPublicId: `plotvista/seed/verification/${agent.userName}`,
        documentResourceType: 'image',
        isVerified: true,
        status: 'approved',
        rejectionReason: null,
        reviewedAt: verifiedAt,
        reviewedBy: admin?._id || null,
        verifiedAt,
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
}
console.log(`Agents ready: ${AGENTS.length}`);

// 2. Listings: create or update in place (matched by owner + title).
let created = 0;
let updated = 0;

for (const item of LISTINGS) {
  const sellerId = agentIds[item.agent];
  const agent = AGENTS.find((a) => a.email === item.agent);
  const photos = item.photos.map((key, index) =>
    toPhoto(PHOTOS[key], index, item.photos.length),
  );

  const isRent = item.listingMode === 'rent';
  const price = isRent ? item.rentAmount : item.salePrice;
  const publishedAt = new Date(now - item.daysAgo * DAY);

  const fields = {
    sellerId,
    title: item.title,
    description: item.description,
    neighborhoodNotes: item.neighborhoodNotes,
    propertyType: item.propertyType,
    listingMode: item.listingMode,
    listingType: item.listingMode,
    typeSpecific: item.typeSpecific || {},
    bedrooms: item.bedrooms ?? null,
    bathrooms: item.bathrooms ?? null,
    area: item.area,
    areaUnit: 'sqft',
    furnishing: item.furnishing,
    salePrice: isRent ? null : item.salePrice,
    rentAmount: isRent ? item.rentAmount : null,
    deposit: isRent ? (item.deposit ?? null) : null,
    maintenance: isRent ? (item.maintenance ?? null) : null,
    rentPeriod: isRent ? item.rentPeriod : null,
    currency: item.currency,
    amenities: item.amenities,
    photos,
    videos: [],
    tour360: null,
    address: item.address,
    location: item.location,
    latitude: item.latitude,
    longitude: item.longitude,
    geo: { type: 'Point', coordinates: [item.longitude, item.latitude] },
    // Legacy single-price fields kept in step for older queries.
    price,
    agentName: agent.name,
    wizardLastStep: 7,
    stage: 'active',
    submittedAt: new Date(publishedAt.getTime() - DAY),
    approvedAt: publishedAt,
    approvedBy: admin?._id || null,
    rejectionReason: null,
    expiresAt: new Date(publishedAt.getTime() + 90 * DAY),
    expires_at: new Date(publishedAt.getTime() + 90 * DAY),
    views: item.views,
    uniqueViews: Math.round(item.views * 0.72),
    profanityFlagged: false,
    profanityReason: null,
    scamFlagged: false,
    scamFlagReason: null,
    images: [],
  };
  fields.completenessScore = calculateCompleteness(fields).score;

  let doc = await Property.findOne({ sellerId, title: item.title });
  if (doc) {
    doc.set(fields);
    doc.markModified('geo');
    await doc.save({ timestamps: false });
    updated += 1;
  } else {
    doc = new Property({
      ...fields,
      createdAt: new Date(publishedAt.getTime() - DAY),
      updatedAt: publishedAt,
    });
    await doc.save({ timestamps: false });
    created += 1;
  }
}

const totalActive = await Property.countDocuments({ stage: 'active' });
console.log(
  `Listings seeded: ${LISTINGS.length} (${created} created, ${updated} updated). Active listings in database: ${totalActive}.`,
);

console.log(
  `Demo seller sign-in: ${AGENTS.map((agent) => agent.email).join(', ')} — password: ${DEMO_SELLER_PASSWORD}`,
);

await mongoose.disconnect();
