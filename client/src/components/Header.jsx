import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';

export default function Header() {
  const { user, logout } = useContext(AuthContext);
  return (
    <header className="movie-header">
      <div className="movie-shell movie-header-inner">
        <Link to="/" className="movie-wordmark"><span aria-hidden="true">▶</span> MyMovies</Link>
        <nav className="movie-header-nav" aria-label="Main navigation">
          {user ? (
            <>
              <Link to="/library">Library</Link>
              <Link to="/profile">Profile</Link>
              <button onClick={logout}>Log out</button>
            </>
          ) : (
            <><Link to="/login">Sign in</Link><Link to="/register" className="movie-nav-register">Register</Link></>
          )}
        </nav>
      </div>
    </header>
  );
}
