import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { FieldError, ErrorBanner } from '../components/Feedback.jsx';
import { ROLE_LABELS } from '../format.js';
import { useSession } from '../session.js';

export function LoginPage() {
  const { login } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [fields, setFields] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    setError(null);
    try {
      const user = await api.login(name, role);
      login(user);
      navigate(location.state?.from ?? '/incidents', { replace: true });
    } catch (err) {
      if (err.fields) setFields(err.fields);
      else setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card narrow">
      <h1>Log in</h1>
      <p className="muted">Enter your name and pick the role you are playing in this session.</p>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="login-name">Display name</label>
        <input
          id="login-name"
          value={name}
          maxLength={50}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(fields.name)}
          aria-describedby="login-name-error"
        />
        <FieldError id="login-name-error" message={fields.name} />

        <fieldset>
          <legend>Role</legend>
          {Object.entries(ROLE_LABELS).map(([code, label]) => (
            <label key={code} className="inline">
              <input
                type="radio"
                name="role"
                value={code}
                checked={role === code}
                onChange={() => setRole(code)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <FieldError message={fields.role} />

        <ErrorBanner error={error} />
        <button type="submit" disabled={busy}>
          Continue
        </button>
      </form>
    </section>
  );
}
