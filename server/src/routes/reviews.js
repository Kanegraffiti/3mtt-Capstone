import express from 'express';
import { createReview, getCommunityReviews, getReviews } from '../controllers/reviewController.js';
import { protect } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/database.js';

const router = express.Router();
router.get('/:movieId/community', requireDatabase, getCommunityReviews);
router.get('/:movieId', getReviews);
router.post('/:movieId', protect, requireDatabase, createReview);
export default router;
