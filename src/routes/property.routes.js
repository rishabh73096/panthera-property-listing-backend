import { Router } from 'express';
import {
  createProperty,
  deleteProperty,
  getAllProperties,
  getPropertyById,
  updateProperty,
} from '../controllers/property.controller.js';
import {
  authenticateAdmin,
  authorizeRoles,
} from '../middleware/auth.middleware.js';

const router = Router();

// Public property browsing
router.get('/', getAllProperties);
router.get('/:id', getPropertyById);

// Protected admin property management
router.post('/', authenticateAdmin, authorizeRoles('admin'), createProperty);
router.put('/:id', authenticateAdmin, authorizeRoles('admin'), updateProperty);
router.delete(
  '/:id',
  authenticateAdmin,
  authorizeRoles('admin'),
  deleteProperty
);

export default router;
