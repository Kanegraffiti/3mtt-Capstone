import { useContext, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { getLiveCatalog, previewMovie, retryLiveCatalog } from '../catalogPreview.js';
import { AuthContext } from '../context/AuthContext.jsx';
import MovieTile, { MoviePoster, movieImage, movieScore } from '../components/MovieTile.jsx';
import ReviewForm from '../components/movie/ReviewForm.jsx';

function selectTrailer(videos) {
  const candidates = (videos?.results || []).filter(({ site, type, key }) =>
    site === 'YouTube' && type === 'Trailer' && /^[A-Za-z0-9_-]{11}$/.test(key));
  return candidates.find((entry) => entry.official) || candidates[0];
}

function MovieControls({ movie }) {
  const { user } = useContext(AuthContext);
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const watchlist = user?.watchlists?.[0];
  const save = async (path, label) => {
    setSaving(true);
    setFeedback('');
    try {
      await api.post(path, { tmdbId: movie.id, title: movie.title, posterPath: movie.poster_path },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      setFeedback(label);
    } catch {
      setFeedback('Couldn’t save this movie. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="movie-detail-actions">
        {user ? (
          <>
            {watchlist ? <button className="movie-action" disabled={saving}
              onClick={() => save(`watchlist/${watchlist._id}/add`, `Saved to ${watchlist.name || 'your watchlist'}.`)}>Add to watchlist</button>
              : <Link to="/library" className="movie-action">Create a watchlist</Link>}
            <button className="movie-action" disabled={saving} onClick={() => save('favorites/add', 'Added to favourites.')}>Add to favourites</button>
          </>
        ) : (
          <Link to="/login" state={{ from: `/movie/${movie.id}` }} className="movie-action">Sign in to save</Link>
        )}
        <button className="movie-action" onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            setFeedback('Movie link copied.');
          } catch {
            setFeedback('Couldn’t copy the link. You can copy it from your browser address bar.');
          }
        }}>Copy link</button>
      </div>
      {feedback && <p role="status" className="movie-muted">{feedback}</p>}
    </>
  );
}

function ReviewDisclosure({ title, children }) {
  const [opened, setOpened] = useState(false);
  return (
    <details className="movie-review-disclosure" onToggle={(event) => {
      if (event.currentTarget.open) setOpened(true);
    }}>
      <summary>
        <span>{title}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none">
          <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      {opened && <div className="movie-review-disclosure-body">{children}</div>}
    </details>
  );
}

function MemberReviews({ reviews, preview }) {
  const records = Array.isArray(reviews?.results) ? reviews.results : null;
  return (
    <>
      {records?.length ? <ul className="movie-review-list">
        {records.slice(0, 6).map((review) => (
          <li key={review.id}>
            <details>
              <summary><span>{review.author || 'TMDB member'}</span>
                {typeof review.author_details?.rating === 'number' && <span className="movie-review-score">{review.author_details.rating}/10</span>}
              </summary>
              <p>{review.content}</p>
            </details>
          </li>
        ))}
      </ul> : <p className="movie-muted">{records ? 'No TMDB members have reviewed this title yet.' : preview ? 'TMDB member reviews aren’t available in the preview.' : 'TMDB member reviews couldn’t be loaded.'}</p>}
    </>
  );
}

function CommunityReviews({ movieId }) {
  const { user } = useContext(AuthContext);
  const [community, setCommunity] = useState({ status: 'loading', posts: [] });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get(`reviews/${movieId}/community`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCommunity({ status: 'ready', posts: Array.isArray(data) ? data : [] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setCommunity({ status: 'error', posts: [] });
      });
    return () => controller.abort();
  }, [movieId, revision]);

  return (
    <>
      {community.status === 'loading' && <p className="movie-muted" role="status">Loading community reviews…</p>}
      {community.status === 'error' && <p className="movie-muted">Community reviews are temporarily unavailable.</p>}
      {community.status === 'ready' && (community.posts.length ? (
        <ul className="movie-review-list">
          {community.posts.slice(0, 8).map((post) => (
            <li className="movie-community-post" key={post.id}>
              <p className="movie-review-score">★ {post.rating}/5</p>
              <p>{post.comment}</p>
            </li>
          ))}
        </ul>
      ) : <p className="movie-muted">No MyMovies reviews yet.</p>)}
      {user ? <ReviewForm movieId={movieId} onSuccess={() => setRevision((value) => value + 1)} />
        : <Link to="/login" state={{ from: `/movie/${movieId}` }} className="movie-link">Sign in to leave a review</Link>}
    </>
  );
}

function DetailsContent({ movie, preview, checking }) {
  const trailer = selectTrailer(movie.videos);
  const score = movieScore(movie);
  const hero = movieImage(movie.backdrop_path, 'w1280');
  const [trailerOpen, setTrailerOpen] = useState(false);
  const recommendations = [...new Map((movie.recommendations?.results || [])
    .filter((item) => item?.id && item.title && item.id !== movie.id).map((item) => [item.id, item])).values()].slice(0, 6);
  const facts = [
    movie.release_date?.slice(0, 4),
    movie.runtime > 0 ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m` : null,
  ].filter(Boolean).join(' · ');

  return (
    <>
      {preview && <div className="movie-notice movie-preview-notice" role="status">
        <p><strong>Preview title.</strong> {checking ? 'The live movie details are loading.' : 'Live ratings, recommendations and reviews aren’t available in this view.'}</p>
      </div>}
      <section className="movie-details-hero">
        {hero && <img className="movie-details-backdrop" src={hero} alt="" decoding="async" />}
        <div className="movie-details-content">
          <div className="movie-detail-poster"><MoviePoster path={movie.poster_path} title={movie.title} eager /></div>
          <div>
            <p className="movie-eyebrow">Movie details</p>
            <h1>{movie.title}</h1>
            {facts && <p className="movie-muted">{facts}</p>}
            <p className="movie-detail-score">
              {score ? <><strong>★ {score}<span>/10</span></strong> <span>TMDB · {Number(movie.vote_count).toLocaleString()} {movie.vote_count === 1 ? 'vote' : 'votes'}</span></> : preview ? 'Live TMDB rating unavailable' : 'Not yet rated on TMDB'}
            </p>
            <ul className="movie-detail-genres" aria-label="Genres">
              {movie.genres?.map((genre) => (
                <li key={genre.id}><Link to={`/?section=popular&genre=${genre.id}`}>{genre.name}</Link></li>
              ))}
            </ul>
            <p className="movie-overview">{movie.overview || 'No synopsis is available for this title yet.'}</p>
            <MovieControls movie={movie} />
          </div>
        </div>
      </section>
      <section className="movie-detail-section" aria-labelledby="movie-trailer-title">
        <h2 id="movie-trailer-title">Trailer</h2>
        {trailer ? (
          <>
            <button type="button" className="movie-action movie-action-primary" aria-expanded={trailerOpen}
              aria-controls="movie-trailer-player" onClick={() => setTrailerOpen(!trailerOpen)}>
              {trailerOpen ? 'Hide trailer' : '▶ Watch trailer'}
            </button>
            <div id="movie-trailer-player" hidden={!trailerOpen}>
              {trailerOpen && <iframe src={`https://www.youtube-nocookie.com/embed/${trailer.key}`}
                title={`${movie.title} trailer`} allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin" className="movie-trailer" />}
            </div>
            <a className="movie-link trailer-external" href={`https://www.youtube.com/watch?v=${trailer.key}`}
              target="_blank" rel="noreferrer">Open on YouTube ↗</a>
          </>
        ) : <p className="movie-muted">{movie.videos ? 'No trailer is listed for this title.' : preview ? 'No trailer is available in this preview.' : 'Trailer information couldn’t be loaded.'}</p>}
      </section>
      {recommendations.length > 0 && (
        <section className="movie-detail-section" aria-labelledby="movie-similar-title">
          <h2 id="movie-similar-title">More like this</h2>
          <div className="movie-grid">{recommendations.map((item) => <MovieTile key={item.id} movie={item} />)}</div>
        </section>
      )}
      <section className="movie-detail-section" aria-labelledby="movie-reviews-title">
        <h2 id="movie-reviews-title">Reviews</h2>
        <ReviewDisclosure title="TMDB member reviews">
          <MemberReviews reviews={movie.reviews} preview={preview} />
        </ReviewDisclosure>
        {!preview && (
          <ReviewDisclosure title="MyMovies community reviews">
            <CommunityReviews movieId={movie.id} />
          </ReviewDisclosure>
        )}
      </section>
    </>
  );
}

function LoadMovie({ id }) {
  const [state, setState] = useState({ status: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let liveFinished = false;
    const previewTimer = window.setTimeout(async () => {
      try {
        const movie = await previewMovie(id, controller.signal);
        if (!controller.signal.aborted && !liveFinished && movie) {
          setState({ status: 'ready', movie, preview: true, checking: true });
        }
      } catch {
        // The live request remains authoritative.
      }
    }, 900);
    getLiveCatalog(`movies/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        liveFinished = true;
        window.clearTimeout(previewTimer);
        if (!data?.id || !data?.title) throw new Error('Invalid movie data');
        if (!controller.signal.aborted) setState({ status: 'ready', movie: data });
      })
      .catch(async (error) => {
        liveFinished = true;
        window.clearTimeout(previewTimer);
        if (controller.signal.aborted) return;
        try {
          const movie = await previewMovie(id, controller.signal);
          if (!controller.signal.aborted && movie) {
            setState({ status: 'ready', movie, preview: true });
            return;
          }
        } catch {
          // A failed preview should not obscure the original error state.
        }
        if (!controller.signal.aborted) setState({ status: error.response?.status === 404 ? 'missing' : 'error' });
      });
    return () => { window.clearTimeout(previewTimer); controller.abort(); };
  }, [id, retry]);

  return (
    <main className="movie-shell">
      <Link to="/" className="movie-link movie-back">← Back to discovery</Link>
      {state.status === 'loading' && <p className="movie-notice" role="status">Loading movie details…</p>}
      {state.status === 'missing' && <div className="movie-notice"><h1>Movie not found</h1><p>This title may no longer be listed.</p></div>}
      {state.status === 'error' && <div className="movie-notice" role="alert">
        <h1>Movie details didn’t load.</h1>
        <button className="movie-action" onClick={() => { retryLiveCatalog(); setState({ status: 'loading' }); setRetry((value) => value + 1); }}>Try again</button>
      </div>}
      {state.status === 'ready' && <DetailsContent movie={state.movie} preview={state.preview} checking={state.checking} />}
    </main>
  );
}

export default function MovieDetails() {
  const { id } = useParams();
  if (!/^\d{1,10}$/.test(id || '')) {
    return <main className="movie-shell"><div className="movie-notice"><h1>Movie not found</h1><Link to="/" className="movie-link">Back to discovery</Link></div></main>;
  }
  return <LoadMovie key={id} id={id} />;
}
