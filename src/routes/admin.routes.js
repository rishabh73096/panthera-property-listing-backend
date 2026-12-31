import { Router } from 'express';
import { getDashboardSummary } from '../controllers/admin.controller.js';
import {
  authenticateAdmin,
  authorizeRoles,
} from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticateAdmin, authorizeRoles('admin'));

router.get('/summary', getDashboardSummary);

export default router;
