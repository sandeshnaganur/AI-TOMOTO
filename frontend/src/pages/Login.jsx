import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sprout,
  User,
} from 'lucide-react';
import api from '../api/client';
import Loader from '../components/Loader';
import { useAuth } from '../context/AuthContext';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1592841200221-a6898f307baa?auto=format&fit=crop&w=1600&q=80';

const FEATURES = [
  {
    Icon: Camera,
    title: 'Snap a leaf, get answers',
    text: 'Use your camera or upload a photo of a tomato leaf for a quick AI analysis.',
  },
  {
    Icon: ShieldCheck,
    title: 'Guidance you can trust',
    text: 'Clear treatment and prevention advice, with an honest warning when a photo is unclear.',
  },
  {
    Icon: Sprout,
    title: 'Keep every result handy',
    text: 'Your analyses are saved in one place so you can track your crop over time.',
  },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [tab, setTab] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);

  // Register
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password recovery
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const switchPanel = (next) => {
    setError('');
    setNotice('');
    setShowPassword(false);
    setTab(next);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password, remember);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not sign in. Please check your details and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!EMAIL_PATTERN.test(regEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const payload = {
      name: name.trim(),
      email: regEmail.trim(),
      password: regPassword,
    };
    if (phone.trim()) payload.phone = phone.trim();
    if (farmLocation.trim()) payload.farm_location = farmLocation.trim();

    setSubmitting(true);
    try {
      await register(payload);
      // Registration alone returns no token; sign in with the new credentials
      // so the farmer lands on Home with a working authenticated session.
      await login(payload.email, payload.password, false);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err, 'Could not create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!EMAIL_PATTERN.test(forgotEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/api/auth/forgot-password', {
        email: forgotEmail.trim(),
      });
      setNotice(
        data?.message ||
          'If an account exists for that email, password reset instructions have been sent.',
      );
    } catch (err) {
      setError(errorMessage(err, 'Could not request a password reset. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!resetToken.trim()) {
      setError('Please enter your reset token.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/api/auth/reset-password', {
        token: resetToken.trim(),
        new_password: newPassword,
      });
      setNotice(data?.message || 'Your password has been reset. You can sign in now.');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setError(errorMessage(err, 'Could not reset your password. Please check the token.'));
    } finally {
      setSubmitting(false);
    }
  };

  const isRecovery = tab === 'forgot' || tab === 'reset';

  return (
    <div className="auth-shell">
      {/* ---------------------------------------------------------------- */}
      {/* Brand / imagery panel                                            */}
      {/* ---------------------------------------------------------------- */}
      <aside className="auth-visual" aria-label="About TomatoCare AI">
        <div className="auth-visual-media" aria-hidden="true">
          <img
            className="auth-visual-image"
            src={HERO_IMAGE}
            alt=""
            onError={(event) => {
              event.currentTarget.style.display = 'none';
            }}
          />
          <div className="auth-overlay" />
        </div>

        <div className="auth-visual-inner">
          <div className="auth-brand">
            <span className="auth-brand-icon" aria-hidden="true">
              <Leaf size={24} strokeWidth={2.3} />
            </span>
            <span className="auth-brand-name">
              Tomato <span>AI</span>
            </span>
          </div>

          <div className="auth-visual-copy">
            <p className="auth-kicker">Smart farming starts here</p>
            <h1 className="auth-headline">
              Healthier tomato crops begin with an early look.
            </h1>
            <p className="auth-lead">
              A simple, farmer-friendly way to spot leaf problems early and take the right next
              step for your plants.
            </p>

            <ul className="auth-features">
              {FEATURES.map(({ Icon, title, text }) => (
                <li className="auth-feature" key={title}>
                  <span className="auth-feature-icon" aria-hidden="true">
                    <Icon size={19} strokeWidth={2.1} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{text}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="auth-footer-note">Built for farmers and agriculture students.</p>
        </div>
      </aside>

      {/* ---------------------------------------------------------------- */}
      {/* Form panel                                                       */}
      {/* ---------------------------------------------------------------- */}
      <section className="auth-panel">
        <div className="auth-panel-scroll">
          <div className="auth-card">
            {!isRecovery ? (
              <>
                <div className="auth-tabs" role="tablist" aria-label="Account access">
                  <button
                    type="button"
                    role="tab"
                    id="tab-login"
                    aria-controls="panel-login"
                    aria-selected={tab === 'login'}
                    className={`auth-tab${tab === 'login' ? ' active' : ''}`}
                    onClick={() => switchPanel('login')}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-register"
                    aria-controls="panel-register"
                    aria-selected={tab === 'register'}
                    className={`auth-tab${tab === 'register' ? ' active' : ''}`}
                    onClick={() => switchPanel('register')}
                  >
                    Register
                  </button>
                </div>

                {error && (
                  <div className="alert alert-error auth-feedback" role="alert">
                    <AlertCircle size={17} aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                {tab === 'login' && (
                  <div
                    className="auth-form"
                    role="tabpanel"
                    id="panel-login"
                    aria-labelledby="tab-login"
                  >
                    <header className="auth-form-head">
                      <h2>Welcome back</h2>
                      <p className="muted">Sign in to keep track of your crop health.</p>
                    </header>

                    <form onSubmit={handleLogin} noValidate>
                      <div className="form-group">
                        <label className="label" htmlFor="login-email">
                          Email address
                        </label>
                        <div className="auth-input-wrap">
                          <Mail size={17} aria-hidden="true" />
                          <input
                            id="login-email"
                            className="input"
                            type="email"
                            name="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="label" htmlFor="login-password">
                          Password
                        </label>
                        <div className="auth-input-wrap">
                          <Lock size={17} aria-hidden="true" />
                          <input
                            id="login-password"
                            className="input"
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            autoComplete="current-password"
                            placeholder="Your password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                          />
                          <button
                            type="button"
                            className="auth-password-toggle"
                            onClick={() => setShowPassword((visible) => !visible)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            aria-pressed={showPassword}
                          >
                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        </div>
                      </div>

                      <div className="auth-alt-actions">
                        <label className="auth-checkbox">
                          <input
                            type="checkbox"
                            checked={remember}
                            onChange={(event) => setRemember(event.target.checked)}
                          />
                          <span>Remember me</span>
                        </label>
                        <button
                          type="button"
                          className="auth-link-button"
                          onClick={() => switchPanel('forgot')}
                        >
                          Forgot password?
                        </button>
                      </div>

                      {submitting && <Loader label="Signing you in…" />}

                      <button
                        type="submit"
                        className="btn btn-primary btn-block auth-submit"
                        disabled={submitting}
                      >
                        Sign in
                        <ArrowRight size={17} aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                )}

                {tab === 'register' && (
                  <div
                    className="auth-form"
                    role="tabpanel"
                    id="panel-register"
                    aria-labelledby="tab-register"
                  >
                    <header className="auth-form-head">
                      <h2>Create your free account</h2>
                      <p className="muted">It only takes a minute to get started.</p>
                    </header>

                    <form onSubmit={handleRegister} noValidate>
                      <div className="form-group">
                        <label className="label" htmlFor="reg-name">
                          Full name
                        </label>
                        <div className="auth-input-wrap">
                          <User size={17} aria-hidden="true" />
                          <input
                            id="reg-name"
                            className="input"
                            type="text"
                            autoComplete="name"
                            placeholder="Your name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="label" htmlFor="reg-email">
                          Email address
                        </label>
                        <div className="auth-input-wrap">
                          <Mail size={17} aria-hidden="true" />
                          <input
                            id="reg-email"
                            className="input"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={regEmail}
                            onChange={(event) => setRegEmail(event.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label className="label" htmlFor="reg-phone">
                            Phone <span className="muted">(optional)</span>
                          </label>
                          <div className="auth-input-wrap">
                            <Phone size={17} aria-hidden="true" />
                            <input
                              id="reg-phone"
                              className="input"
                              type="tel"
                              autoComplete="tel"
                              placeholder="98765 43210"
                              value={phone}
                              onChange={(event) => setPhone(event.target.value)}
                            />
                          </div>
                        </div>
                        <div className="form-group">
                          <label className="label" htmlFor="reg-location">
                            Farm location <span className="muted">(optional)</span>
                          </label>
                          <div className="auth-input-wrap">
                            <MapPin size={17} aria-hidden="true" />
                            <input
                              id="reg-location"
                              className="input"
                              type="text"
                              autoComplete="address-level2"
                              placeholder="Village / city"
                              value={farmLocation}
                              onChange={(event) => setFarmLocation(event.target.value)}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label className="label" htmlFor="reg-password">
                            Password
                          </label>
                          <div className="auth-input-wrap">
                            <Lock size={17} aria-hidden="true" />
                            <input
                              id="reg-password"
                              className="input"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              placeholder="At least 8 characters"
                              value={regPassword}
                              onChange={(event) => setRegPassword(event.target.value)}
                              required
                            />
                          </div>
                        </div>
                        <div className="form-group">
                          <label className="label" htmlFor="reg-confirm">
                            Confirm password
                          </label>
                          <div className="auth-input-wrap">
                            <Lock size={17} aria-hidden="true" />
                            <input
                              id="reg-confirm"
                              className="input"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              placeholder="Repeat password"
                              value={confirmPassword}
                              onChange={(event) => setConfirmPassword(event.target.value)}
                              required
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="auth-link-button auth-show-toggle"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? 'Hide passwords' : 'Show passwords'}
                      </button>

                      {submitting && <Loader label="Creating your account…" />}

                      <button
                        type="submit"
                        className="btn btn-primary btn-block auth-submit"
                        disabled={submitting}
                      >
                        Create account
                        <ArrowRight size={17} aria-hidden="true" />
                      </button>
                    </form>
                  </div>
                )}
              </>
            ) : (
              <div className="auth-form" role="tabpanel" aria-label="Password recovery">
                <button
                  type="button"
                  className="auth-back"
                  onClick={() => switchPanel('login')}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back to login
                </button>

                {error && (
                  <div className="alert alert-error auth-feedback" role="alert">
                    <AlertCircle size={17} aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}
                {notice && (
                  <div className="alert alert-success auth-feedback" role="status">
                    <CheckCircle2 size={17} aria-hidden="true" />
                    <span>{notice}</span>
                  </div>
                )}

                {tab === 'forgot' ? (
                  <>
                    <header className="auth-form-head">
                      <span className="auth-recovery-icon" aria-hidden="true">
                        <KeyRound size={22} />
                      </span>
                      <h2>Reset your password</h2>
                      <p className="muted">
                        Enter your email and we will share reset instructions.
                      </p>
                    </header>

                    <form onSubmit={handleForgot} noValidate>
                      <div className="form-group">
                        <label className="label" htmlFor="forgot-email">
                          Email address
                        </label>
                        <div className="auth-input-wrap">
                          <Mail size={17} aria-hidden="true" />
                          <input
                            id="forgot-email"
                            className="input"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={forgotEmail}
                            onChange={(event) => setForgotEmail(event.target.value)}
                            required
                          />
                        </div>
                      </div>

                      {submitting && <Loader label="Sending instructions…" />}

                      <button
                        type="submit"
                        className="btn btn-primary btn-block auth-submit"
                        disabled={submitting}
                      >
                        Send reset instructions
                        <ArrowRight size={17} aria-hidden="true" />
                      </button>
                    </form>

                    <button
                      type="button"
                      className="auth-link-button auth-recovery-switch"
                      onClick={() => switchPanel('reset')}
                    >
                      Already have a reset token? Set a new password
                    </button>
                  </>
                ) : (
                  <>
                    <header className="auth-form-head">
                      <span className="auth-recovery-icon" aria-hidden="true">
                        <KeyRound size={22} />
                      </span>
                      <h2>Choose a new password</h2>
                      <p className="muted">Enter the reset token and your new password.</p>
                    </header>

                    <form onSubmit={handleReset} noValidate>
                      <div className="form-group">
                        <label className="label" htmlFor="reset-token">
                          Reset token
                        </label>
                        <div className="auth-input-wrap">
                          <KeyRound size={17} aria-hidden="true" />
                          <input
                            id="reset-token"
                            className="input"
                            type="text"
                            placeholder="Paste your token"
                            value={resetToken}
                            onChange={(event) => setResetToken(event.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="label" htmlFor="reset-password">
                          New password
                        </label>
                        <div className="auth-input-wrap">
                          <Lock size={17} aria-hidden="true" />
                          <input
                            id="reset-password"
                            className="input"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            placeholder="At least 8 characters"
                            value={newPassword}
                            onChange={(event) => setNewPassword(event.target.value)}
                            required
                          />
                          <button
                            type="button"
                            className="auth-password-toggle"
                            onClick={() => setShowPassword((visible) => !visible)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            aria-pressed={showPassword}
                          >
                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        </div>
                      </div>

                      {submitting && <Loader label="Updating password…" />}

                      <button
                        type="submit"
                        className="btn btn-primary btn-block auth-submit"
                        disabled={submitting}
                      >
                        Set new password
                        <ArrowRight size={17} aria-hidden="true" />
                      </button>
                    </form>

                    <button
                      type="button"
                      className="auth-link-button auth-recovery-switch"
                      onClick={() => switchPanel('forgot')}
                    >
                      Request a new reset token
                    </button>
                  </>
                )}
              </div>
            )}

            <p className="auth-demo-note">
              Demo: create a free farmer account to get started.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
