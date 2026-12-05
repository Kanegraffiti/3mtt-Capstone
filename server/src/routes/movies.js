import express from 'express';
import { browseMovies, searchMovies, trendingMovies, movieDetails, movieVideos, movieProviders, recommendedMovies, advancedRecommendations } from '../controllers/movieController.js';
import { protect } from '../middleware/auth.js';
import { requireDatabase } from '../middleware/database.js';

const router = express.Router();
router.get('/browse', browseMovies);
router.get('/search', searchMovies);
router.get('/trending', trendingMovies);
router.get('/recommendations', protect, requireDatabase, recommendedMovies);
router.get('/recommendations/advanced', protect, requireDatabase, advancedRecommendations);
router.get('/:id/videos', movieVideos);
router.get('/:id/providers', movieProviders);
router.get('/:id', movieDetails);
export default router;
