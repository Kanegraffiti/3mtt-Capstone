import { useState } from 'react';
import { Link } from 'react-router-dom';

export function movieScore(movie) {
  const score = Number(movie.vote_average);
  return movie.vote_count > 0 && Number.isFinite(score) ? score.toFixed(1) : null;
}

export function movieImage(path, size) {
  return typeof path === 'string' && /^\/[\w.-]+$/.test(path)
    ? `https://image.tmdb.org/t/p/${size}${path}`
    : null;
}

export function MoviePoster({ path, title, eager = false, size = 'w342' }) {
  const [failed, setFailed] = useState(false);
  const src = movieImage(path, size);
  if (failed || !src) return <div className="movie-poster-fallback" aria-hidden="true"><span>▤</span> No poster</div>;
  return (
    <img src={src} alt={eager ? `Poster for ${title}` : ''} width="342" height="513"
      decoding="async" loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
  );
}

export default function MovieTile({ movie, genreNames = {} }) {
  const score = movieScore(movie);
  const year = movie.release_date?.slice(0, 4);
  const genre = genreNames[movie.genre_ids?.[0]];
  return (
    <article className="movie-tile">
      <Link to={`/movie/${movie.id}`} className="movie-tile-link">
        <div className="movie-tile-art">
          <MoviePoster key={movie.poster_path} path={movie.poster_path} title={movie.title} />
          {score && <span className="movie-score" aria-label={`TMDB rating ${score} out of 10`}>★ {score}</span>}
        </div>
        <h3>{movie.title}</h3>
        <p>{[year, genre].filter(Boolean).join(' · ') || 'Movie'}</p>
      </Link>
    </article>
  );
}
