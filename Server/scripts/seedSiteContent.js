import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';
import SiteContent from '../models/SiteContent.js';

const DEFAULT_CONTENT = [
  {
    key: 'home_meta_title',
    value: 'PlotVista — Find your next property',
    description: 'SEO title for the home page.',
  },
  {
    key: 'home_meta_description',
    value:
      'Discover thoughtfully selected properties across India with PlotVista.',
    description: 'SEO description for the home page.',
  },
  {
    key: 'meta_title_home',
    value: 'PlotVista | Curated Living',
    description: 'Browser title for the home page.',
  },
  {
    key: 'meta_description_home',
    value: "Discover rare properties in the world's most desired locations.",
    description: 'Meta description for the home page.',
  },
  {
    key: 'home_hero_headline',
    value: 'Find your next property.',
    description: 'Hero headline on the home page.',
  },
  {
    key: 'home_hero_subheadline',
    value: "Discover rare properties in the world's most desired locations.",
    description: 'Hero subheadline on the home page.',
  },
  {
    key: 'home_search_placeholder',
    value: 'Search a title, address, or place',
    description: 'Placeholder text for the home search box.',
  },
  {
    key: 'home_featured_title',
    value: 'The most exclusive properties',
    description: 'Title for the featured listings section.',
  },
  {
    key: 'home_featured_subtitle',
    value: 'Ranked by asking price, updated live from every active listing.',
    description: 'Subtitle for the featured listings section.',
  },
  {
    key: 'footer_copyright',
    value: '© {year} PlotVista. All rights reserved.',
    description: 'Footer copyright text. Use {year} for the current year.',
  },
  {
    key: 'footer_tagline',
    value: 'Discover thoughtfully selected properties for your next chapter.',
    description: 'Footer tagline.',
  },
  {
    key: 'meta_title_search',
    value: 'Search Listings | PlotVista',
    description: 'Browser title for the search page.',
  },
  {
    key: 'meta_description_search',
    value: 'Browse properties on PlotVista.',
    description: 'Meta description for the search page.',
  },
];

await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);

let created = 0;
let skipped = 0;

for (const item of DEFAULT_CONTENT) {
  const existing = await SiteContent.findOne({ key: item.key });
  if (existing) {
    skipped += 1;
  } else {
    await SiteContent.create(item);
    created += 1;
  }
}

const total = await SiteContent.countDocuments();
console.log(
  `Site content seeded: ${DEFAULT_CONTENT.length} defaults (${created} created, ${skipped} skipped).`,
);
console.log(`Site content in database: ${total}.`);

await mongoose.disconnect();
