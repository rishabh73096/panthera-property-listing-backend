import express from 'express';
import rateLimit from 'express-rate-limit';
import { trackVisit } from '../controllers/analytics.controller.js';

const router = express.Router();

const visitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many analytics requests. Please try again later.',
  },
});

router.post('/visit', visitLimiter, trackVisit);

export default router;
