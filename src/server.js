import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import propertyRoutes from './routes/property.routes.js';
import enquiryRoutes from './routes/enquiry.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import subscriberRoutes from './routes/subscriber.routes.js';
import contactRoutes from './routes/contact.routes.js';
import { sanitizeRequestInputs } from './middleware/security.middleware.js';
import { AppError } from './utils/apiResponse.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/error.middleware.js';

const app = express();
const PORT = Number(process.env.PORT) || 8000;
const RAW_CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const ALLOWED_ORIGINS = RAW_CLIENT_URL.split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers & strict CORS allowlist
app.use(helmet());
app.use(
  cors({
    origin: (requestOrigin, callback) => {
      if (!requestOrigin) {
        return callback(null, true);
      }
      const normalized = requestOrigin.replace(/\/$/, '');
      if (ALLOWED_ORIGINS.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new AppError('Origin not allowed by CORS policy', 403));
    },
    credentials: true,
  })
);

// Body parsing with size limits & NoSQL operator sanitization
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeRequestInputs);

// Root endpoint
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Panthera Property Listing API is running',
    environment: process.env.NODE_ENV || 'development',
  });
});

// Health check endpoint
app.get('/api/health', (_req, res) => {
  const dbReadyState = mongoose.connection.readyState;
  const isDbConnected = dbReadyState === 1;

  res.status(isDbConnected ? 200 : 503).json({
    success: isDbConnected,
    status: isDbConnected ? 'ok' : 'degraded',
    service: 'panthera-property-listing-api',
    database: isDbConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/subscribers', subscriberRoutes);
app.use('/api/contacts', contactRoutes);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    console.error('Startup error: JWT_SECRET is not defined in environment variables.');
    process.exit(1);
  }

  if (
    process.env.NODE_ENV === 'production' &&
    process.env.JWT_SECRET.length < 32
  ) {
    console.error(
      'Startup error: JWT_SECRET must be at least 32 characters in production.'
    );
    process.exit(1);
  }

  await connectDB();

  app.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
    );
  });
};

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  startServer();
}

export { app, startServer };
