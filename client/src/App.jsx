import Header from './components/Header.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import PrivateRoute from './components/PrivateRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

const AuthForm = lazy(() => import('./components/AuthForm.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Library = lazy(() => import('./pages/Library.jsx'));
const MovieDetails = lazy(() => import('./pages/MovieDetails.jsx'));
const SharedList = lazy(() => import('./pages/SharedList.jsx'));

function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <AuthProvider>
      <Header />
      <OfflineBanner />
      <div className="movie-main-content">
      <Suspense fallback={<p className="movie-shell movie-muted" role="status">Loading page…</p>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<AuthForm mode="login" />} />
        <Route path="/register" element={<AuthForm mode="register" />} />
        <Route element={<PrivateRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/library" element={<Library />} />
        </Route>
        <Route path="/list/:id" element={<SharedList />} />
        <Route path="/movie/:id" element={<MovieDetails />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      </div>
      <footer className="movie-footer">
        <div className="movie-shell movie-footer-inner">
          <div className="movie-footer-byline">
            <a className="movie-maker-credit" href="https://kelechiannabellenwankwo.com/">
              <span className="movie-maker-mark" aria-hidden="true" />
              <span>Made with love by Kanegraffiti</span>
            </a>
            <a href="https://github.com/Kanegraffiti/3mtt-Capstone" target="_blank" rel="noreferrer">Source code</a>
          </div>
          <div className="movie-credit">
            <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
              <img src="/tmdb-logo.svg" alt="The Movie Database" width="54" height="24" />
            </a>
            <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
          </div>
        </div>
      </footer>
    </AuthProvider>
  );
}

export default App;
