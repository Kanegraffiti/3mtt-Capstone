import { useState, useContext, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';

export default function AuthForm({ mode = 'login' }) {
  const { login, register } = useContext(AuthContext);
  const [isLogin, setIsLogin] = useState(mode === 'login');
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [message, setMessage] = useState('');

  const navigate = useNavigate();
  const { state } = useLocation();

  const toggleForm = () => {
    setIsLogin(!isLogin);
    setMessage("");
  };

  useEffect(() => {
    setIsLogin(mode === 'login');
  }, [mode]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let success = false;
    if (isLogin) {
      success = await login(formData.email, formData.password);
      if (success) {
        const from = typeof state?.from === 'string' && /^\/movie\/\d+$/.test(state.from) ? state.from : '/profile';
        navigate(from, { replace: true });
      } else {
        setMessage('Invalid email or password');
      }
    } else {
      success = await register(formData.name, formData.email, formData.password);
      if (success) {
        setMessage('Registration successful! Please log in.');
        setIsLogin(true);
      } else {
        setMessage('Registration failed');
      }
    }
  };

  return (
    <div className="min-h-[65vh] flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md movie-account-card bg-surface p-6 rounded-3xl shadow-xl text-white">
        <h2 className="text-2xl font-bold mb-4 text-center">
          {isLogin ? "Login to MyMovies" : "Create Your Account"}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <input
              type="text"
              name="name"
              placeholder="Full Name"
              value={formData.name}
              onChange={handleChange}
              className="w-full p-3 movie-field"
              required
            />
          )}
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={handleChange}
            className="w-full p-3 movie-field"
            required
          />
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            className="w-full p-3 movie-field"
            required
          />

          <button
            type="submit"
            className="movie-action movie-action-primary w-full"
          >
            {isLogin ? "Login" : "Register"}
          </button>
        </form>

        {message && (
          <p className="mt-4 text-center text-sm text-red-400">{message}</p>
        )}

        <div className="mt-4 text-center">
          <button
            onClick={toggleForm}
            className="movie-link cursor-pointer"
          >
            {isLogin
              ? "Don't have an account? Register"
              : "Already have an account? Login"}
          </button>
        </div>
      </div>
    </div>
  );
}
