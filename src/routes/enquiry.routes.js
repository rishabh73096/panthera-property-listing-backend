import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  createEnquiry,
  deleteEnquiry,
  getAllEnquiries,
  getEnquiryById,
  updateEnquiryStatus,
} from '../controllers/enquiry.controller.js';
import {
  authenticateAdmin,
  authorizeRoles,
} from '../middleware/auth.middleware.js';

const router = Router();

const enquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many enquiry submissions. Please try again later.',
  },
});

// Public enquiry submission (rate-limited)
router.post('/', enquiryRateLimiter, createEnquiry);

// Protected admin enquiry management
router.get('/', authenticateAdmin, authorizeRoles('admin'), getAllEnquiries);
router.get('/:id', authenticateAdmin, authorizeRoles('admin'), getEnquiryById);
router.patch(
  '/:id/status',
  authenticateAdmin,
  authorizeRoles('admin'),
  updateEnquiryStatus
);
router.delete(
  '/:id',
  authenticateAdmin,
  authorizeRoles('admin'),
  deleteEnquiry
);

export default router;
