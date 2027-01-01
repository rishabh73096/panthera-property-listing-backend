import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  deleteContact,
  listContacts,
  submitContact,
  updateContactStatus,
} from '../controllers/contact.controller.js';
import {
  authenticateAdmin,
  authorizeRoles,
} from '../middleware/auth.middleware.js';

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many contact requests. Please try again later.',
  },
});

router.post('/', contactLimiter, submitContact);

router.get('/', authenticateAdmin, authorizeRoles('admin'), listContacts);
router.patch(
  '/:id/status',
  authenticateAdmin,
  authorizeRoles('admin'),
  updateContactStatus
);
router.delete(
  '/:id',
  authenticateAdmin,
  authorizeRoles('admin'),
  deleteContact
);

export default router;
