import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';
import FeatureFlag from '../models/FeatureFlag.js';

const DEFAULT_FLAGS = [
  { key: 'enable_2fa', description: 'Allow users to enable two-factor authentication.' },
  { key: 'enable_comparison', description: 'Allow side-by-side listing comparison.' },
  { key: 'enable_deal_completion', description: 'Enable deal completion workflow.' },
  { key: 'enable_google_oauth', description: 'Allow Google OAuth sign-in.' },
  { key: 'enable_offers', description: 'Enable offers and counter-offers.' },
  { key: 'enable_recommendations', description: 'Show recommended listings.' },
  { key: 'enable_rich_media', description: 'Enable rich media uploads.' },
  { key: 'enable_saved_searches', description: 'Enable saved searches and alerts.' },
];

await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);

let created = 0;
let updated = 0;

for (const flag of DEFAULT_FLAGS) {
  const existing = await FeatureFlag.findOne({ key: flag.key });
  if (existing) {
    existing.enabled = true;
    existing.description = flag.description;
    await existing.save();
    updated += 1;
  } else {
    await FeatureFlag.create({ ...flag, enabled: true, scope: 'all' });
    created += 1;
  }
}

const total = await FeatureFlag.countDocuments();
console.log(`Feature flags seeded: ${DEFAULT_FLAGS.length} defaults (${created} created, ${updated} updated).`);
console.log(`Feature flags in database: ${total} (all enabled).`);

await mongoose.disconnect();
