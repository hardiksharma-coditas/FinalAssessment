import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { SeverityBadge } from '../components/Badges.jsx';
import { ErrorBanner, FieldError, LoadState } from '../components/Feedback.jsx';
import { Timeline } from '../components/Timeline.jsx';
import {
  ACTION_STATUS_LABELS,
  ACTION_TYPE_LABELS,
  formatDateTime,
  formatDuration,
} from '../format.js';
import { useFreshData } from '../hooks/useFreshData.js';

const SECTIONS = [
  ['impact', 'Impact'],
  ['rootCause', 'Root cause'],
  ['wentWell', 'What went well'],
  ['toImprove', 'What could be improved'],
];

export function PostmortemPage() {
  const { id } = useParams();
  const location = useLocation();
  const {
    data: pm,
    error,
    loading,
    setData,
  } = useFreshData(() => api.getPostmortem(id), [id, location.key]);
  // Unsaved edits; null until the user types, so refetches never overwrite a draft.
  const [draft, setDraft] = useState(null);
  const [fields, setFields] = useState({});
  const [saveError, setSaveError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!pm) {
    return (
      <LoadState
        error={error}
        loading={loading}
        notFoundText="No postmortem for this incident yet"
        backTo={`/incidents/${id}`}
        backLabel="Back to incident"
      />
    );
  }

  const values = draft ?? pm.sections;
  const canEdit = pm.permissions.canEdit;

  const handleSave = async (event) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    setSaveError(null);
    try {
      const saved = await api.savePostmortem(id, values);
      setData(saved);
      setDraft(null);
      setSavedAt(saved.updatedAt);
    } catch (err) {
      if (err.fields) setFields(err.fields);
      else setSaveError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="postmortem">
      <ErrorBanner error={error} />
      <p>
        <Link to={`/incidents/${id}`}>← Back to incident</Link>
      </p>
      <h1>Postmortem: {pm.summary.title}</h1>

      <section className="card">
        <h2>Summary</h2>
        <p>{pm.summary.description}</p>
        <dl className="facts">
          <dt>Severity</dt>
          <dd>
            <SeverityBadge severity={pm.severity} />
          </dd>
          <dt>Affected services</dt>
          <dd>{pm.services.map((s) => s.name).join(', ')}</dd>
          <dt>Started</dt>
          <dd>{formatDateTime(pm.startedAt)}</dd>
          <dt>Resolved</dt>
          <dd>{pm.resolvedAt ? formatDateTime(pm.resolvedAt) : 'Not resolved (reopened)'}</dd>
          <dt>Duration</dt>
          <dd>{formatDuration(pm.durationMs)}</dd>
        </dl>
      </section>

      <form className="card" onSubmit={handleSave} noValidate>
        <h2>Analysis</h2>
        {SECTIONS.map(([name, label]) => (
          <div key={name} className="pm-section">
            <h3>
              <label htmlFor={`pm-${name}`}>{label}</label>
            </h3>
            {canEdit ? (
              <textarea
                id={`pm-${name}`}
                rows={4}
                maxLength={10000}
                value={values[name]}
                onChange={(e) => setDraft({ ...values, [name]: e.target.value })}
              />
            ) : (
              <p className="pre">
                {values[name] || <span className="muted">Not written yet</span>}
              </p>
            )}
            <FieldError message={fields[name]} />
          </div>
        ))}
        <ErrorBanner error={saveError} />
        {canEdit && (
          <div className="form-actions">
            <button type="submit" disabled={busy}>
              Save
            </button>
            {savedAt && !draft && <span className="muted">Saved {formatDateTime(savedAt)}</span>}
          </div>
        )}
      </form>

      <section className="card">
        <h2>Action items</h2>
        {pm.actions.length === 0 ? (
          <p className="empty">No action items</p>
        ) : (
          <ul>
            {pm.actions.map((a) => (
              <li key={a.id}>
                {a.description} — {a.owner.name} · {ACTION_TYPE_LABELS[a.type]} ·{' '}
                {ACTION_STATUS_LABELS[a.status]}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Timeline</h2>
        <Timeline entries={pm.timeline} />
      </section>
    </article>
  );
}
