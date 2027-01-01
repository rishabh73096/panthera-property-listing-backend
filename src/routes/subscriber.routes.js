import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  broadcastMockEmail,
  createSubscriber,
  deleteSubscriber,
  listSubscribers,
} from '../controllers/subscriber.controller.js';
import {
  authenticateAdmin,
  authorizeRoles,
} from '../middleware/auth.middleware.js';

const router = express.Router();

const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many subscription attempts. Please try again later.',
  },
});

router.post('/', subscribeLimiter, createSubscriber);

router.get('/', authenticateAdmin, authorizeRoles('admin'), listSubscribers);
router.post(
  '/mock-email',
  authenticateAdmin,
  authorizeRoles('admin'),
  broadcastMockEmail
);
router.delete(
  '/:id',
  authenticateAdmin,
  authorizeRoles('admin'),
  deleteSubscriber
);

export default router;
