import Watchlist from '../models/Watchlist.js';
import Review from '../models/Review.js';
import Recommendation from '../models/Recommendation.js';
import {
  MovieApiError, browseRequest, getMovieDetails, movieId, moviePage, searchRequest, tmdbRequest,
} from '../services/tmdb.js';

export function sendMovieError(res, error) {
  if (error instanceof MovieApiError) return res.status(error.status).json({ message: error.message });
  return res.status(500).json({ message: 'Something went wrong while loading movie data.' });
}

async function sendPage(res, build) {
  try {
    const { path, params } = build();
    res.json(moviePage(await tmdbRequest(path, params)));
  } catch (error) {
    sendMovieError(res, error);
  }
}

export const searchMovies = (req, res) => sendPage(res, () => searchRequest(req.query));
export const browseMovies = (req, res) => sendPage(res, () => browseRequest(req.query));
export const trendingMovies = (req, res) => sendPage(res, () =>
  browseRequest({ section: 'trending', page: req.query.page }));

export const movieDetails = async (req, res) => {
  try {
    res.json(await getMovieDetails(tmdbRequest, req.params.id));
  } catch (error) {
    sendMovieError(res, error);
  }
};

function movieResource(resource) {
  return async (req, res) => {
    try {
      res.json(await tmdbRequest(`/movie/${movieId(req.params.id)}/${resource}`));
    } catch (error) {
      sendMovieError(res, error);
    }
  };
}

export const movieVideos = movieResource('videos');
export const movieProviders = movieResource('watch/providers');

export const recommendedMovies = async (req, res) => {
  try {
    // Fetch movies from user's watchlists and rated movies
    const lists = await Watchlist.find({ user: req.user });
    const watchlistIds = lists.flatMap(l => l.movies.map(m => m.tmdbId));
    const reviews = await Review.find({ userId: req.user });
    const ratedIds = reviews.map(r => r.movieId);
    const uniqueIds = [...new Set([...watchlistIds, ...ratedIds])].slice(0, 5);

    if (uniqueIds.length === 0) {
      return res.json({ results: [] });
    }

    const responses = await Promise.all(
      uniqueIds.map(id =>
        tmdbRequest(`/movie/${movieId(String(id))}/recommendations`)
      )
    );

    const all = responses.flatMap(r => r.results || []);
    const seen = new Set();
    const deduped = [];
    for (const m of all) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        deduped.push(m);
      }
    }

    res.json({ results: deduped });
  } catch (err) {
    sendMovieError(res, err);
  }
};


export const advancedRecommendations = async (req, res) => {
  try {
    const reviews = await Review.find({ userId: req.user });
    if (reviews.length === 0) {
      await Recommendation.deleteMany({ user: req.user });
      return res.json({ results: [] });
    }
    // fetch movie genres for each reviewed movie
    const reviewDetails = await Promise.all(
      reviews.map(r =>
        tmdbRequest(`/movie/${movieId(r.movieId)}`)
      )
    );
    const genreMap = {};
    reviewDetails.forEach((data, idx) => {
      const genres = data.genres || [];
      genres.forEach(g => {
        if (!genreMap[g.id]) genreMap[g.id] = [];
        genreMap[g.id].push(reviews[idx].rating);
      });
    });
    const genreScores = {};
    Object.keys(genreMap).forEach(id => {
      const vals = genreMap[id];
      genreScores[id] = vals.reduce((a, b) => a + b, 0) / vals.length;
    });
    const trending = await tmdbRequest('/trending/movie/week');
    const scored = (trending.results || []).map(m => {
      const scores = (m.genre_ids || []).map(g => genreScores[g] || 0);
      const score = scores.length ? scores.reduce((a,b) => a+b,0) / scores.length : 0;
      return { ...m, score };
    }).sort((a,b) => b.score - a.score);

    await Recommendation.deleteMany({ user: req.user });
    const docs = scored.slice(0, 10).map(m => ({
      user: req.user,
      movieId: m.id,
      title: m.title,
      posterPath: m.poster_path,
      score: m.score,
    }));
    if (docs.length > 0) await Recommendation.insertMany(docs);
    res.json({ results: scored.slice(0, 10) });
  } catch (err) {
    sendMovieError(res, err);
  }
};
