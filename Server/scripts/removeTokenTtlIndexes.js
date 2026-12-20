import 'dotenv/config';
import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);
import mongoose from 'mongoose';

const collectionNames = ['emailverifications', 'passwordresets'];

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be configured.');
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const existingCollections = await db
    .listCollections({}, { nameOnly: true })
    .toArray();

  for (const collectionName of collectionNames) {
    if (!existingCollections.some((item) => item.name === collectionName)) {
      console.log(`Collection ${collectionName} does not exist.`);
      continue;
    }

    const collection = db.collection(collectionName);
    const indexes = await collection.indexes();
    const ttlIndex = indexes.find(
      (index) =>
        index.key.expiresAt === 1 &&
        typeof index.expireAfterSeconds !== 'undefined',
    );

    if (ttlIndex) {
      await collection.dropIndex(ttlIndex.name);
      console.log(`Removed TTL index ${ttlIndex.name} from ${collectionName}.`);
    } else {
      console.log(`No TTL index found on ${collectionName}.`);
    }
  }
} finally {
  await mongoose.disconnect();
}
