import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorBanner, FieldError, LoadState } from '../components/Feedback.jsx';
import { SEVERITIES } from '../format.js';
import { useFreshData } from '../hooks/useFreshData.js';
import { useSession } from '../session.js';

export function DeclareIncidentPage() {
  const { user } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const services = useFreshData(() => api.listServices(), [location.key]);
  const [form, setForm] = useState({
    title: '',
    severity: 'SEV3',
    serviceIds: [],
    description: '',
  });
  const [fields, setFields] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user.role === 'STAKEHOLDER') {
    return (
      <section>
        <h1>Declare incident</h1>
        <p>Stakeholders have read-only access.</p>
        <Link to="/incidents">Back to incidents</Link>
      </section>
    );
  }

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const toggleService = (id) =>
    setForm({
      ...form,
      serviceIds: form.serviceIds.includes(id)
        ? form.serviceIds.filter((s) => s !== id)
        : [...form.serviceIds, id],
    });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    setError(null);
    try {
      const incident = await api.declareIncident(form);
      navigate(`/incidents/${incident.id}`);
    } catch (err) {
      if (err.fields) setFields(err.fields);
      else setError(err);
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h1>Declare incident</h1>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="declare-title">Title</label>
        <input id="declare-title" value={form.title} maxLength={200} onChange={set('title')} />
        <FieldError message={fields.title} />

        <label htmlFor="declare-severity">Severity</label>
        <select id="declare-severity" value={form.severity} onChange={set('severity')}>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <FieldError message={fields.severity} />

        <fieldset>
          <legend>Affected services</legend>
          {services.data ? (
            services.data.map((s) => (
              <label key={s.id} className="inline">
                <input
                  type="checkbox"
                  checked={form.serviceIds.includes(s.id)}
                  onChange={() => toggleService(s.id)}
                />
                {s.name} <span className="muted">({s.team})</span>
              </label>
            ))
          ) : (
            <LoadState error={services.error} loading={services.loading} />
          )}
        </fieldset>
        <FieldError message={fields.serviceIds} />

        <label htmlFor="declare-description">Description</label>
        <textarea
          id="declare-description"
          rows={4}
          value={form.description}
          maxLength={5000}
          onChange={set('description')}
        />
        <FieldError message={fields.description} />

        <ErrorBanner error={error} />
        <div className="form-actions">
          <button type="submit" disabled={busy}>
            Declare incident
          </button>
          <Link to="/incidents">Cancel</Link>
        </div>
      </form>
    </section>
  );
}
