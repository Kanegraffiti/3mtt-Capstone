import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getLiveCatalog, previewCollection, retryLiveCatalog } from '../catalogPreview.js';
import MovieTile, { movieImage, movieScore } from '../components/MovieTile.jsx';

const SECTIONS = {
  trending: 'Trending this week',
  popular: 'Popular',
  'top-rated': 'Top rated',
};

const GENRES = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  18: 'Drama', 14: 'Fantasy', 27: 'Horror', 9648: 'Mystery', 10749: 'Romance',
  878: 'Science fiction', 53: 'Thriller', 99: 'Documentary', 10751: 'Family',
  36: 'History', 10402: 'Music', 10770: 'TV movie', 10752: 'War', 37: 'Western',
};

const GENRE_OPTIONS = [28, 35, 18, 878, 10749, 53, 27, 16, 12, 80, 14, 9648, 99];

function CollectionGrid({ query, section, genre, page, onPage, onReset }) {
  const [state, setState] = useState({ status: 'loading', results: [], pages: 0 });
  const [retry, setRetry] = useState(0);
  const heading = query ? `Results for “${query}”` :
    genre ? `${GENRES[genre]} movies` : state.preview ? 'Preview catalog' : SECTIONS[section];

  useEffect(() => {
    const controller = new AbortController();
    let liveFinished = false;
    const previewTimer = window.setTimeout(async () => {
      try {
        const fallback = await previewCollection({ query, genre, page, signal: controller.signal });
        if (!controller.signal.aborted && !liveFinished && fallback.results.length) {
          setState({ status: 'ready', preview: true, checking: true, ...fallback });
        }
      } catch {
        // The live request remains authoritative.
      }
    }, 900);
    const params = query ? { q: query, page } : { section, page, ...(genre && { genre }) };
    getLiveCatalog(query ? 'movies/search' : 'movies/browse', { params, signal: controller.signal })
      .then(({ data }) => {
        liveFinished = true;
        window.clearTimeout(previewTimer);
        if (!Array.isArray(data.results)) throw new Error('Invalid movie results');
        const results = [...new Map(data.results
          .filter((movie) => movie?.id && movie.title)
          .map((movie) => [movie.id, movie])).values()];
        if (!controller.signal.aborted) setState({ status: 'ready', results, pages: Math.min(500, Number(data.total_pages) || 0) });
      })
      .catch(async () => {
        liveFinished = true;
        window.clearTimeout(previewTimer);
        if (controller.signal.aborted) return;
        try {
          const fallback = await previewCollection({ query, genre, page, signal: controller.signal });
          if (!controller.signal.aborted) setState({ status: 'ready', preview: true, ...fallback });
        } catch {
          if (!controller.signal.aborted) setState({ status: 'error', results: [], pages: 0 });
        }
      });
    return () => { window.clearTimeout(previewTimer); controller.abort(); };
  }, [query, section, genre, page, retry]);

  const retryCatalog = () => {
    retryLiveCatalog();
    setState({ status: 'loading', results: [], pages: 0 });
    setRetry((value) => value + 1);
  };

  const featured = !query && !genre && page === 1 && state.results.find((m) => m.backdrop_path && m.overview);
  const back = featured && movieImage(featured.backdrop_path, 'w1280');

  return (
    <>
      {state.preview && (
        <div className="movie-notice movie-preview-notice" role="status">
          <p><strong>Preview catalog.</strong> {state.checking ? 'Loading live movies. Browse this short selection while you wait.' : 'Live movie data is temporarily unavailable. Live rankings and ratings aren’t shown.'}</p>
          <button className="movie-action" onClick={retryCatalog} disabled={state.checking}>Retry live catalog</button>
        </div>
      )}
      {featured && (
        <section className="movie-feature" aria-label="Featured movie">
          {back && <img src={back} alt="" className="movie-feature-image" fetchPriority="high" decoding="async" />}
          <div className="movie-feature-copy">
            <p className="movie-eyebrow">{state.preview ? 'Preview pick' : `Featured · ${SECTIONS[section]}`}</p>
            <h2>{featured.title}</h2>
            <p className="movie-feature-meta">
              {[featured.release_date?.slice(0, 4), movieScore(featured) && `★ ${movieScore(featured)} TMDB`].filter(Boolean).join(' · ')}
            </p>
            <p className="movie-feature-summary">{featured.overview}</p>
            <Link to={`/movie/${featured.id}`} className="movie-action movie-action-primary">Movie details <span aria-hidden="true">↗</span></Link>
          </div>
        </section>
      )}
      <section className="movie-results" aria-labelledby="movie-results-title" aria-busy={state.status === 'loading'}>
        <div className="movie-section-title">
          <h2 id="movie-results-title">{heading}</h2>
          {state.pages > 1 && <span className="movie-muted">Page {page} of {state.pages}</span>}
        </div>
        {state.status === 'loading' && (
          <div role="status">
            <p className="movie-muted">Loading movies…</p>
            <div className="movie-grid" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <div className="movie-placeholder" key={i} />)}</div>
          </div>
        )}
        {state.status === 'error' && (
          <div className="movie-notice" role="alert">
            <h3>The movie catalog didn’t load.</h3>
            <p>It may take a moment to wake up. Give it another try.</p>
            <button className="movie-action" onClick={retryCatalog}>Try again</button>
          </div>
        )}
        {state.status === 'ready' && (state.results.length ? (
          <div className="movie-grid">
            {state.results.map((movie) => <MovieTile key={movie.id} movie={movie} genreNames={GENRES} />)}
          </div>
        ) : (
          <div className="movie-notice">
            <h3>No movies found.</h3>
            <p>{query ? 'Try a different title or go back to browsing.' : 'Try another genre or return to the first page.'}</p>
            <button className="movie-action" onClick={onReset}>Back to all movies</button>
          </div>
        ))}
        {state.pages > 1 && (
          <nav aria-label="Movie result pages" className="movie-pagination">
            <button className="movie-action" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
            <button className="movie-action" disabled={page >= state.pages} onClick={() => onPage(page + 1)}>Next</button>
          </nav>
        )}
      </section>
    </>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') || '').trim().slice(0, 100);
  const rawSection = params.get('section');
  const section = Object.hasOwn(SECTIONS, rawSection) ? rawSection : 'trending';
  const genre = Object.hasOwn(GENRES, params.get('genre')) ? params.get('genre') : '';
  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 500 ? rawPage : 1;
  const [search, setSearch] = useState(query);

  useEffect(() => setSearch(query), [query]);

  function browse(nextSection = section, nextGenre = genre) {
    setSearch('');
    setParams({ ...(nextSection !== 'trending' && { section: nextSection }), ...(nextGenre && { genre: nextGenre }) });
  }

  function changePage(nextPage) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete('page');
    else next.set('page', String(nextPage));
    setParams(next);
    document.getElementById('movie-discovery-controls')?.scrollIntoView({ block: 'start' });
  }

  return (
    <main className="movie-shell">
      <div className="movie-discovery-intro">
        <div>
          <p className="movie-eyebrow">Movie discovery</p>
          <h1>Find your next favourite.</h1>
        </div>
        <form className="movie-search" role="search" onSubmit={(event) => {
          event.preventDefault();
          const q = search.trim();
          if (q) setParams({ q });
          else browse('trending', '');
        }}>
          <label className="sr-only" htmlFor="movie-search">Search by movie title</label>
          <input id="movie-search" type="search" placeholder="Search by movie title" value={search}
            maxLength={100} onChange={(event) => setSearch(event.target.value)} />
          <button type="submit" className="movie-action movie-action-primary">Search</button>
        </form>
      </div>
      <div id="movie-discovery-controls" className="movie-discovery-controls">
        {query ? (
          <button className="movie-action" onClick={() => browse('trending', '')}>← Back to discovery</button>
        ) : (
          <>
            <div className="movie-tabs" role="group" aria-label="Movie collections">
              {Object.entries(SECTIONS).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={section === value}
                  onClick={() => browse(value, value === 'trending' ? '' : genre)}>{label}</button>
              ))}
            </div>
            <div className="movie-genres" role="group" aria-label="Filter by genre">
              <button type="button" aria-pressed={!genre} onClick={() => browse(section, '')}>All genres</button>
              {GENRE_OPTIONS.map((value) => (
                <button key={value} type="button" aria-pressed={genre === String(value)}
                  onClick={() => browse(section === 'trending' ? 'popular' : section, String(value))}>{GENRES[value]}</button>
              ))}
            </div>
          </>
        )}
      </div>
      <CollectionGrid key={JSON.stringify([query, section, genre, page])} query={query} section={section}
        genre={genre} page={page} onPage={changePage} onReset={() => browse('trending', '')} />
    </main>
  );
}
