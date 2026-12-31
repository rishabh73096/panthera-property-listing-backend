import { Router } from 'express';
import {
  createEnquiry,
  deleteEnquiry,
  getAllEnquiries,
  getEnquiryById,
  updateEnquiryStatus,
} from '../controllers/enquiry.controller.js';

const router = Router();

// Public enquiry submission
router.post('/', createEnquiry);

// TODO(Module 06): Protect all admin enquiry management routes below with auth middleware
router.get('/', getAllEnquiries);
router.get('/:id', getEnquiryById);
router.patch('/:id/status', updateEnquiryStatus);
router.delete('/:id', deleteEnquiry);

export default router;
