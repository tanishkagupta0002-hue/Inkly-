import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import FormField from '../components/FormField.jsx';
import useForm from '../hooks/useForm.js';
import { useAuth } from '../context/AuthContext.jsx';
import { validateLogin } from '../utils/validators.js';

const initialValues = { name: '', email: '', password: '' };

export default function Login() {
  const { isAuthenticated, isGuest, login, loginAsGuest } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const destination = location.state?.from || '/';
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const { values, errors, handleChange, handleSubmit } = useForm(
    initialValues,
    validateLogin,
    async (submitted) => {
      setServerError('');
      setBusy(true);
      try {
        await login(submitted);
        // The Navigate below sends the user on once the context has updated.
      } catch (err) {
        setServerError(err.message);
        setBusy(false);
      }
    },
    { resetOnSuccess: false }
  );

  // A signed-in account goes straight to the page they asked for. Guests may still sign in.
  if (isAuthenticated && !isGuest) return <Navigate to={destination} replace />;

  function continueAsGuest() {
    loginAsGuest();
    navigate(destination, { replace: true });
  }

  return (
    <div className="login-page">
      <div className="login-box">
        <div className="login-logo">Inkly<span>.</span></div>
        <h1>Welcome back</h1>
        <p>Sign in to write, comment and save. Guests can read all stories.</p>

        <form onSubmit={handleSubmit} noValidate>
          <FormField label="Full name" name="name" placeholder="Enter your name"
            value={values.name} onChange={handleChange} error={errors.name} />
          <FormField label="Email" name="email" type="email" placeholder="Enter your email"
            value={values.email} onChange={handleChange} error={errors.email} />
          <FormField label="Password" name="password" type="password" placeholder="At least 6 characters"
            value={values.password} onChange={handleChange} error={errors.password} />
          {serverError && <p className="error" role="alert" style={{ marginBottom: 10 }}>{serverError}</p>}
          <button type="submit" className="gradient-btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Please wait…' : 'Continue →'}
          </button>
        </form>

        <div className="login-line"><span>or</span></div>
        <button type="button" className="guest-btn" onClick={continueAsGuest}>
          Continue as Guest
        </button>
      </div>
    </div>
  );
}
