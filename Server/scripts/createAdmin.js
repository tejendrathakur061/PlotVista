import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';
import User, { hashPassword } from '../models/User.js';

/**
 * Create (or promote) an admin account. Admin accounts are not self-serve:
 * registration only allows buyer and seller. Run this once per environment.
 *
 *   node scripts/createAdmin.js <email> <password> [name]
 */
const [email, password, name = 'PlotVista Admin'] = process.argv.slice(2);

if (!email || !password) {
  console.error('Usage: node scripts/createAdmin.js <email> <password> [name]');
  process.exit(1);
}

if (password.length < 8) {
  console.error('Password must be at least 8 characters.');
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);

const normalizedEmail = email.toLowerCase().trim();
const existing = await User.findOne({ email: normalizedEmail });

if (existing) {
  existing.role = 'admin';
  existing.isVerified = true;
  existing.deleted = false;
  existing.deletedAt = null;
  if (name) existing.name = name;
  await existing.save();
  console.log(`Promoted existing account to admin: ${normalizedEmail}`);
} else {
  await User.create({
    name,
    userName: normalizedEmail.split('@')[0].slice(0, 30),
    email: normalizedEmail,
    password: await hashPassword(password),
    role: 'admin',
    isVerified: true,
  });
  console.log(`Created admin account: ${normalizedEmail}`);
}

await mongoose.disconnect();
