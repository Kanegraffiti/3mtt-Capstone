import { createHash } from 'node:crypto';
import Review from '../models/Review.js';
import { movieId, MovieApiError, tmdbRequest } from '../services/tmdb.js';

const sendReviewError = (res, error) => {
  if (error instanceof MovieApiError) return res.status(error.status).json({ message: error.message });
  return res.status(500).json({ message: 'Something went wrong while handling reviews.' });
};

export const createReview = async (req, res) => {
  try {
    const id = movieId(req.params.movieId);
    const { rating, comment } = req.body || {};
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Choose a whole-number rating from 1 to 5.' });
    }
    if (comment != null && (typeof comment !== 'string' || comment.length > 1000)) {
      return res.status(400).json({ message: 'Use a comment of 1,000 characters or fewer.' });
    }
    const review = await Review.create({
      userId: req.user,
      movieId: id,
      rating,
      comment: comment?.trim(),
    });
    res.status(201).json(review);
  } catch (error) {
    sendReviewError(res, error);
  }
};

export const getReviews = async (req, res) => {
  try {
    const id = movieId(req.params.movieId);
    const data = await tmdbRequest(`/movie/${id}/reviews`);
    res.json(data.results || []);
  } catch (error) {
    sendReviewError(res, error);
  }
};

export const getCommunityReviews = async (req, res) => {
  try {
    const id = movieId(req.params.movieId);
    const reviews = await Review.find({
      movieId: id,
      comment: { $type: 'string', $ne: '' },
    }).sort({ createdAt: -1 }).limit(20).select('rating comment createdAt').lean();

    res.json(reviews.filter(({ comment }) => comment.trim()).map((review) => ({
      id: createHash('sha256').update(String(review._id)).digest('hex').slice(0, 20),
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt,
    })));
  } catch (error) {
    sendReviewError(res, error);
  }
};
