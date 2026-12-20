import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';
import User, { hashPassword } from '../models/User.js';

const password = 'Password123!';

const demoUsers = [
  { name: 'Demo Buyer', userName: 'demobuyer', email: 'buyer@plotvista.com', role: 'buyer' },
  { name: 'Demo Agent', userName: 'demoagent', email: 'agent@plotvista.com', role: 'seller', isVerified: true },
];

await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);

for (const demo of demoUsers) {
  const normalizedEmail = demo.email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    existing.role = demo.role;
    existing.isVerified = demo.isVerified ?? existing.isVerified;
    existing.deleted = false;
    existing.deletedAt = null;
    await existing.save();
    console.log(`Updated existing demo account: ${normalizedEmail}`);
  } else {
    await User.create({
      ...demo,
      email: normalizedEmail,
      password: await hashPassword(password),
    });
    console.log(`Created demo account: ${normalizedEmail} (${demo.role})`);
  }
}

console.log('Demo password for both accounts: Password123!');
await mongoose.disconnect();
