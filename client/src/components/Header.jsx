import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';

export default function Header() {
  const { user, logout } = useContext(AuthContext);

  const [showChristmasCap, setShowChristmasCap] = useState(false);
  useEffect(() => {
    const startsAt = Date.parse('2026-12-18T00:00:00+01:00');
    const endsAt = Date.parse('2027-01-01T00:00:00+01:00');
    const refresh = () => {
      const now = Date.now();
      setShowChristmasCap(now >= startsAt && now < endsAt);
    };

    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="movie-header">
      <div className="movie-shell movie-header-inner">
        <Link to="/" className="movie-wordmark"><span aria-hidden="true" style={{ position: 'relative' }}>▶
              {showChristmasCap && (
                <svg aria-hidden="true" focusable="false" width="20" height="16" viewBox="0 0 22 18"
                  style={{ position: 'absolute', top: '-6px', left: '-5px', pointerEvents: 'none' }}>
                  <path d="M3 13.2C4.3 6.4 7.5 3 12.6 2.5c2.9-.3 5.5 1 7 3.6l-4.1 1c-1-1.2-2.4-1.2-3.1.6L11 12.2Z" fill="#cf3455" stroke="#721d32" strokeWidth=".75" strokeLinejoin="round" />
                  <path d="M2.9 12.2l8.6-1.9c1-.2 1.9.4 2.1 1.3l.3 1.4c.2.8-.4 1.6-1.3 1.8l-8.7 1.9c-.9.2-1.8-.3-2-1.2l-.3-1.3c-.2-.9.4-1.8 1.3-2Z" fill="#fffaf1" stroke="#b39399" strokeWidth=".55" />
                  <circle cx="19.1" cy="6.6" r="2.25" fill="#fffaf1" stroke="#b39399" strokeWidth=".55" />
                </svg>
              )}
</span> MyMovies</Link>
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
