import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import connectDB from './config/database.js';
import cookieParser from 'cookie-parser';
import authRoute from './routes/authRoutes.js';
import userRoute from './routes/userRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import publicListingRoutes from './routes/publicListingRoutes.js';
import geocodingRoutes from './routes/geocodingRoutes.js';
import geoRoutes from './routes/geoRoutes.js';
import devRoutes from './routes/devRoutes.js';
import { startExpiryJob } from './jobs/expiryJob.js';
import { startReminderJob } from './jobs/reminderJob.js';

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_URL?.replace(/\/$/, '') || 'http://localhost:5173',
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.use('/api/auth', authRoute);
app.use('/api/users', userRoute);
app.use('/api/geocoding', geocodingRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/listings', publicListingRoutes);
if (process.env.NODE_ENV !== 'production') {
  app.use('/api/dev', devRoutes);
}

connectDB()
  .then(() => {
    console.log('Connected to MongoDB');
    app.listen(process.env.PORT || 5000, () => {
      console.log(`Server is running on port ${process.env.PORT || 5000}`);
    });
    startExpiryJob();
    startReminderJob();
  })
  .catch((error) => {
    console.error('MongoDB Connection Error:', error);
    process.exit(1);
  });
