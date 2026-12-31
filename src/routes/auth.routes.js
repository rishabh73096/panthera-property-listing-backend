import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  changePassword,
  getMe,
  login,
  logout,
} from '../controllers/auth.controller.js';
import {
  authenticateAdmin,
  authorizeRoles,
} from '../middleware/auth.middleware.js';

const router = Router();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

router.post('/login', loginRateLimiter, login);
router.get('/me', authenticateAdmin, authorizeRoles('admin'), getMe);
router.patch(
  '/change-password',
  authenticateAdmin,
  authorizeRoles('admin'),
  changePassword
);
router.post('/logout', logout);

export default router;
