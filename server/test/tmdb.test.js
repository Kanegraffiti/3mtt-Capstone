import test from 'node:test';
import assert from 'node:assert/strict';
import {
  browseRequest, createTmdbClient, getMovieDetails, moviePage, searchRequest,
} from '../src/services/tmdb.js';

test('browse uses the weekly trending, popular and top rated endpoints and retains the requested page', () => {
  assert.deepEqual(browseRequest({ section: 'trending', page: '2' }), {
    path: '/trending/movie/week', params: { page: '2' },
  });
  assert.equal(browseRequest({ section: 'popular' }).path, '/movie/popular');
  assert.equal(browseRequest({ section: 'top-rated' }).path, '/movie/top_rated');
  assert.throws(() => browseRequest({ page: '501' }), { status: 400 });
  assert.throws(() => browseRequest({ section: ['trending', 'popular'] }), { status: 400 });
});

test('genre routes use real discovery; title search only sends supported parameters', () => {
  assert.deepEqual(browseRequest({ section: 'top-rated', genre: '35' }), {
    path: '/discover/movie',
    params: { page: '1', with_genres: '35', include_adult: 'false', sort_by: 'vote_average.desc', 'vote_count.gte': '100' },
  });
  assert.equal(browseRequest({ section: 'trending', genre: '28' }).params.sort_by, 'popularity.desc');
  assert.deepEqual(searchRequest({ q: ' Arrival ', genre: '35', year: '2016', page: '3' }), {
    path: '/search/movie', params: { query: 'Arrival', include_adult: 'false', page: '3', year: '2016' },
  });
  assert.equal(searchRequest({ year: '2016' }).params.primary_release_year, '2016');
});

test('movie pages preserve pagination without fetching a second overlapping page', () => {
  assert.deepEqual(moviePage({ page: 3, total_pages: 900, total_results: 805, results: [{ id: 1 }, { id: 2, adult: true }] }), {
    page: 3, total_pages: 500, total_results: 805, results: [{ id: 1 }],
  });
});

test('detail extras come in one request, but a failed optional bundle can fall back to core details', async () => {
  const calls = [];
  const movie = { id: 42, title: 'The Movie' };
  const result = await getMovieDetails(async (path, params) => {
    calls.push([path, params]);
    if (params) throw Object.assign(new Error('upstream error'), { status: 502 });
    return movie;
  }, '42');
  assert.deepEqual(calls, [
    ['/movie/42', { append_to_response: 'videos,reviews,recommendations' }],
    ['/movie/42', undefined],
  ]);
  assert.equal(result, movie);
  await assert.rejects(() => getMovieDetails(() => assert.fail('Invalid ID used upstream'), '42/videos'), { status: 400 });
  await assert.rejects(() => getMovieDetails(async () => { throw Object.assign(new Error('missing'), { status: 404 }); }, '42'), { status: 404 });
});

test('movie API sanitizes error responses and only shares successful responses from cache', async () => {
  let calls = 0;
  const data = { page: 2, results: [{ id: 10 }] };
  const request = createTmdbClient({
    getKey: () => 'test-key',
    fetchImpl: async (url) => {
      calls++;
      assert.equal(new URL(url).searchParams.get('page'), '2');
      if (calls === 1) return { status: 401, ok: false };
      return { status: 200, ok: true, json: async () => data };
    },
  });
  await assert.rejects(() => request('/trending/movie/week', { page: '2' }), { status: 502, message: 'Could not load movie data. Please try again.' });
  const [a, b] = await Promise.all([
    request('/trending/movie/week', { page: '2' }),
    request('/trending/movie/week', { page: '2' }),
  ]);
  assert.equal(a, data);
  assert.equal(b, data);
  assert.equal(await request('/trending/movie/week', { page: '2' }), data);
  assert.equal(calls, 2);
});
