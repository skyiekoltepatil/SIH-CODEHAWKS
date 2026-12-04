import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export default function AuthModal({ onClose }) {
  const { login, register } = useContext(AuthContext);
  const navigate = useNavigate();
  const [tab, setTab] = useState('login'); // 'login' or 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await login(email.trim(), password, 'citizen');
      onClose();
      navigate('/dashboard');
    } catch (err) {
      setError(err?.message?.replace('Firebase: ', '') || 'Security verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setIsLoading(true);

    try {
      await register(email.trim(), password, 'citizen', { name: name.trim() });
      onClose();
      navigate('/dashboard');
    } catch (err) {
      setError(err?.message?.replace('Firebase: ', '') || 'Registration failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Citizen Authentication">
      <div className="modal auth-card">
        <div className="modal-header" style={{ borderBottom: 'none', paddingBottom: 0 }}>
          <h3>{tab === 'login' ? 'Welcome Back' : 'Create an Account'}</h3>
          <button type="button" className="close-modal" onClick={onClose} aria-label="Close modal">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab-btn ${tab === 'login' ? 'active' : ''}`}
            onClick={() => {
              setTab('login');
              setError('');
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={`auth-tab-btn ${tab === 'register' ? 'active' : ''}`}
            onClick={() => {
              setTab('register');
              setError('');
            }}
          >
            Register
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              margin: '15px 24px 0',
              background: '#fee2e2',
              color: '#b91c1c',
              padding: '10px 14px',
              borderRadius: '6px',
              fontSize: '0.85rem',
            }}
          >
            <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: '6px' }}></i>{' '}
            {error}
          </div>
        )}

        <div className="modal-body" style={{ paddingTop: '1rem' }}>
          {tab === 'login' ? (
            <form className="auth-form" onSubmit={handleLogin}>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your registered email"
                  required
                />
              </div>
              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>
              <button type="submit" className="btn-primary full-width" disabled={isLoading}>
                {isLoading ? 'Verifying Security...' : 'Secure Login'}
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleRegister}>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="As per Aadhaar"
                  required
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="form-group">
                <label>Create Password</label>
                <input
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  required
                />
              </div>
              <button type="submit" className="btn-primary full-width" disabled={isLoading}>
                {isLoading ? 'Creating Account...' : 'Register Now'}
              </button>
            </form>
          )}

          <div style={{ marginTop: '14px', textAlign: 'center', fontSize: '0.85rem' }}>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(tab === 'register' ? '/register' : '/login');
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#2563eb',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {tab === 'register'
                ? 'Register with Aadhaar / DigiLocker e-KYC →'
                : 'Sign in with Aadhaar / DigiLocker e-KYC →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
