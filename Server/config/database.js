import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);

import mongoose from 'mongoose';

const connectDB = async () => {
  return await mongoose.connect(process.env.MONGODB_URI);
};

export default connectDB;