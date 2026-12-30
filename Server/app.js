import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import connectDB from './config/database.js';
import cookieParser from 'cookie-parser';
import authRoute from './routes/authRoutes.js';
import userRoute from './routes/userRoutes.js';
import propertyRoutes from './routes/propertyRoutes.js';
import publicListingRoutes from './routes/publicListingRoutes.js';
import geocodingRoutes from './routes/geocodingRoutes.js';
import geoRoutes from './routes/geoRoutes.js';
import devRoutes from './routes/devRoutes.js';
import savedListingRoutes from './routes/savedListingRoutes.js';
import collectionRoutes from './routes/collectionRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import enquiryRoutes from './routes/enquiryRoutes.js';
import adminEnquiryRoutes from './routes/adminEnquiryRoutes.js';
import blockRoutes from './routes/blockRoutes.js';
import inquiryRoutes from './routes/inquiryRoutes.js';
import agentLeadRoutes from './routes/agentLeadRoutes.js';
import agentAvailabilityRoutes from './routes/agentAvailabilityRoutes.js';
import agentAnalyticsRoutes from './routes/agentAnalyticsRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import agentSlotsRoutes from './routes/agentSlotsRoutes.js';
import adminReportRoutes from './routes/adminReportRoutes.js';
import adminUserRoutes from './routes/adminUserRoutes.js';
import adminModerationRoutes from './routes/adminModerationRoutes.js';
import adminDecisionRoutes from './routes/adminDecisionRoutes.js';
import adminAuditRoutes from './routes/adminAuditRoutes.js';
import featureFlagRoutes from './routes/featureFlagRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import adminAnnouncementRoutes from './routes/adminAnnouncementRoutes.js';
import siteContentRoutes from './routes/siteContentRoutes.js';
import adminSiteContentRoutes from './routes/adminSiteContentRoutes.js';
import adminDuplicateRoutes from './routes/adminDuplicateRoutes.js';
import adminAnalyticsRoutes from './routes/adminAnalyticsRoutes.js';
import offerRoutes from './routes/offerRoutes.js';
import dealRoutes from './routes/dealRoutes.js';
import adminDealRoutes from './routes/adminDealRoutes.js';
import comparisonRoutes from './routes/comparisonRoutes.js';
import savedSearchRoutes from './routes/savedSearchRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import seoRoutes from './routes/seoRoutes.js';
import { startExpiryJob } from './jobs/expiryJob.js';
import { startReminderJob } from './jobs/reminderJob.js';
import { startDigestJob } from './jobs/notificationDigestJob.js';
import { startLeadReminderJob } from './jobs/leadReminderJob.js';
import { startAppointmentReminderJob } from './jobs/appointmentReminderJob.js';
import { startDuplicateDetectionJob } from './jobs/duplicateDetectionJob.js';
import { startOfferExpiryJob } from './jobs/offerExpiryJob.js';
import { startSavedSearchAlertJob } from './jobs/savedSearchAlertJob.js';
import { startOrphanedMediaCleanupJob } from './jobs/orphanedMediaCleanupJob.js';
import { DIGEST_ENABLED } from './config/notificationDigest.js';

const app = express();
app.set('trust proxy', 1);

const isProduction = process.env.NODE_ENV === 'production';
const frontendOriginsRaw = process.env.FRONTEND_URL || '';
const frontendOrigins = frontendOriginsRaw
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

if (isProduction && frontendOrigins.length === 0) {
  console.error('FRONTEND_URL is missing in production. CORS will block all browser requests.');
}

const devOrigins = ['http://127.0.0.1:5173', 'http://localhost:5173'];
const allowedOrigins = isProduction
  ? frontendOrigins
  : [...frontendOrigins, ...devOrigins];


app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true); // non-browser clients
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (!isProduction) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  }),
);
app.use(compression({ threshold: 512 }));
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/', seoRoutes);
app.use('/api/auth', authRoute);
app.use('/api/users', userRoute);
app.use('/api/geocoding', geocodingRoutes);
app.use('/api/geo', geoRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/listings', publicListingRoutes);
app.use('/api/saved', savedListingRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/admin/enquiries', adminEnquiryRoutes);
app.use('/api/blocks', blockRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/agent/leads', agentLeadRoutes);
app.use('/api/agent/availability', agentAvailabilityRoutes);
app.use('/api/agent/analytics', agentAnalyticsRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/agent', agentSlotsRoutes);
app.use('/api/admin', adminReportRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/moderation', adminModerationRoutes);
app.use('/api/admin/decisions', adminDecisionRoutes);
app.use('/api/admin/audit', adminAuditRoutes);
app.use('/api/feature-flags', featureFlagRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/admin/announcements', adminAnnouncementRoutes);
app.use('/api/site-content', siteContentRoutes);
app.use('/api/admin/site-content', adminSiteContentRoutes);
app.use('/api/admin/duplicates', adminDuplicateRoutes);
app.use('/api/admin/duplicate-suggestions', adminDuplicateRoutes);
app.use('/api/admin/moderation/duplicates', adminDuplicateRoutes);
app.use('/api/admin/analytics', adminAnalyticsRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/deals', dealRoutes);
app.use('/api/admin/deals', adminDealRoutes);
app.use('/api/comparisons', comparisonRoutes);
app.use('/api/saved-searches', savedSearchRoutes);
app.use('/api/recommendations', recommendationRoutes);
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
    startDigestJob({ enabled: DIGEST_ENABLED });
    startLeadReminderJob();
    startAppointmentReminderJob();
    startDuplicateDetectionJob();
    startOfferExpiryJob();
    startSavedSearchAlertJob();
    startOrphanedMediaCleanupJob();
  })
  .catch((error) => {
    console.error('MongoDB Connection Error:', error);
    process.exit(1);
  });
