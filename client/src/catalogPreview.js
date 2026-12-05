import { api } from './api.js';

let cooldownUntil = 0;

export function retryLiveCatalog() {
  cooldownUntil = 0;
}

export async function getLiveCatalog(path, options) {
  if (Date.now() < cooldownUntil) throw new Error('Live catalog cooling down');
  try {
    return await api.get(path, { ...options, timeout: 8000 });
  } catch (error) {
    if (!options.signal.aborted && (!error.response || error.response.status >= 500 ||
      error.response.status === 404 && path === 'movies/browse')) {
      cooldownUntil = Date.now() + 30000;
    }
    throw error;
  }
}

let previewMovies;

async function loadPreview(signal) {
  if (previewMovies) return previewMovies;
  const response = await fetch('/catalog-preview.json', { signal });
  if (!response.ok) throw new Error('Preview catalog unavailable');
  const data = await response.json();
  if (!Array.isArray(data.movies)) throw new Error('Preview catalog unavailable');
  previewMovies = data.movies.filter((movie) => movie?.id && movie.title).map((movie) => ({
    ...movie, vote_average: undefined, vote_count: undefined, reviews: undefined, recommendations: undefined,
  }));
  return previewMovies;
}

export async function previewCollection({ query, genre, page, signal }) {
  const movies = (await loadPreview(signal)).filter((movie) => {
    if (query) return movie.title.toLowerCase().includes(query.toLowerCase());
    return !genre || movie.genre_ids?.includes(Number(genre));
  });
  const pageSize = 18;
  return {
    results: movies.slice((page - 1) * pageSize, page * pageSize),
    pages: Math.ceil(movies.length / pageSize),
  };
}

export async function previewMovie(id, signal) {
  const movies = await loadPreview(signal);
  return movies.find((movie) => String(movie.id) === id);
}
