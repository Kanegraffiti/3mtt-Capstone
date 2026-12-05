import fetch from 'node-fetch';

const BASE_URL = 'https://api.themoviedb.org/3';
const MAX_PAGE = 500;
const CACHE_SIZE = 150;

export class MovieApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const movieId = (id) => {
  if (typeof id !== 'string' || !/^[1-9]\d{0,11}$/.test(id)) {
    throw new MovieApiError(400, 'Invalid movie ID.');
  }
  return id;
};

const pageNumber = (page = '1') => {
  if (typeof page !== 'string' || !/^[1-9]\d{0,2}$/.test(page) || Number(page) > MAX_PAGE) {
    throw new MovieApiError(400, 'Page must be between 1 and 500.');
  }
  return page;
};

const genreNumber = (genre) => {
  if (genre == null || genre === '') return null;
  if (typeof genre !== 'string' || !/^[1-9]\d{0,5}$/.test(genre)) {
    throw new MovieApiError(400, 'Invalid genre ID.');
  }
  return genre;
};

const releaseYear = (year) => {
  if (year == null || year === '') return null;
  if (typeof year !== 'string' || !/^\d{4}$/.test(year)) {
    throw new MovieApiError(400, 'Use a four-digit release year.');
  }
  return year;
};

export function browseRequest({ section = 'trending', page, genre } = {}) {
  if (!['trending', 'popular', 'top-rated'].includes(section)) {
    throw new MovieApiError(400, 'Unknown movie collection.');
  }

  const params = { page: pageNumber(page) };
  const genreId = genreNumber(genre);
  if (!genreId) {
    const paths = {
      trending: '/trending/movie/week',
      popular: '/movie/popular',
      'top-rated': '/movie/top_rated',
    };
    return { path: paths[section], params };
  }

  params.with_genres = genreId;
  params.include_adult = 'false';
  params.sort_by = section === 'top-rated' ? 'vote_average.desc' : 'popularity.desc';
  if (section === 'top-rated') params['vote_count.gte'] = '100';
  return { path: '/discover/movie', params };
}

export function searchRequest({ q = '', page, year, genre, sortBy } = {}) {
  if (typeof q !== 'string' || q.trim().length > 150) {
    throw new MovieApiError(400, 'Use a movie title of 150 characters or fewer.');
  }
  const title = q.trim();
  const filterYear = releaseYear(year);
  if (title) {
    const params = { query: title, page: pageNumber(page), include_adult: 'false' };
    if (filterYear) params.year = filterYear;
    return { path: '/search/movie', params };
  }

  const request = browseRequest({ section: sortBy === 'vote_average.desc' ? 'top-rated' : 'popular', page, genre });
  if (!filterYear && request.path === '/discover/movie') return request;
  const params = {
    ...request.params,
    include_adult: 'false',
    sort_by: request.params.sort_by || (sortBy === 'vote_average.desc' ? 'vote_average.desc' : 'popularity.desc'),
  };
  if (sortBy === 'vote_average.desc') params['vote_count.gte'] = '100';
  if (filterYear) params.primary_release_year = filterYear;
  return { path: '/discover/movie', params };
}

export function moviePage(data) {
  const page = Number(data.page) || 1;
  const totalPages = Number(data.total_pages) || 0;
  const totalResults = Number(data.total_results) || 0;
  return {
    results: (Array.isArray(data.results) ? data.results : []).filter((movie) => movie && !movie.adult),
    page,
    total_pages: Math.min(totalPages, MAX_PAGE),
    total_results: totalResults,
  };
}

export function createTmdbClient({ fetchImpl = fetch, getKey = () => process.env.TMDB_API_KEY, ttlMs = 120_000 } = {}) {
  const cache = new Map();
  const pending = new Map();

  async function request(path, params = {}) {
    const key = getKey();
    if (!key) throw new MovieApiError(503, 'Movie data is currently unavailable.');
    const query = new URLSearchParams(params);
    query.sort();
    const cacheKey = `${path}?${query}`;
    const cached = cache.get(cacheKey);
    if (cached && cached.until > Date.now()) return cached.data;
    if (pending.has(cacheKey)) return pending.get(cacheKey);

    const operation = (async () => {
      query.set('api_key', key);
      let response;
      try {
        response = await fetchImpl(`${BASE_URL}${path}?${query}`, {
          signal: AbortSignal.timeout(6500),
          headers: { Accept: 'application/json' },
        });
      } catch (error) {
        const timeout = error.name === 'AbortError' || error.name === 'TimeoutError';
        throw new MovieApiError(timeout ? 504 : 502, 'Could not reach the movie database. Please try again.');
      }

      if (response.status === 404) throw new MovieApiError(404, 'Movie not found.');
      if (response.status === 429) throw new MovieApiError(503, 'Movie data is busy. Please try again shortly.');
      if (!response.ok) throw new MovieApiError(502, 'Could not load movie data. Please try again.');

      let data;
      try {
        data = await response.json();
      } catch {
        throw new MovieApiError(502, 'The movie database returned an invalid response.');
      }
      if (!data || typeof data !== 'object' || Array.isArray(data) || data.success === false) {
        throw new MovieApiError(502, 'The movie database returned an invalid response.');
      }
      cache.delete(cacheKey);
      if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, { data, until: Date.now() + ttlMs });
      return data;
    })();

    pending.set(cacheKey, operation);
    try {
      return await operation;
    } finally {
      pending.delete(cacheKey);
    }
  }

  return request;
}

export async function getMovieDetails(request, id) {
  const path = `/movie/${movieId(id)}`;
  try {
    return await request(path, { append_to_response: 'videos,reviews,recommendations' });
  } catch (error) {
    // Optional extras shouldn't prevent guests from reading the core movie.
    if (error.status === 404 || error.status === 503) throw error;
    return request(path);
  }
}

export const tmdbRequest = createTmdbClient();
