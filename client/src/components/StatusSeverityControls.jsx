import { api } from '../api.js';
import { SEVERITIES, STATUSES, STATUS_LABELS } from '../format.js';

/** Editors change status and severity here; each change is saved immediately. */
export function StatusSeverityControls({ incident, onMutate }) {
  const change = (field) => (e) =>
    onMutate(() => api.updateIncident(incident.id, { [field]: e.target.value }));

  return (
    <section className="card">
      <h2>Status &amp; severity</h2>
      <div className="inline-form">
        <label>
          Status{' '}
          <select value={incident.status} onChange={change('status')}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Severity{' '}
          <select value={incident.severity} onChange={change('severity')}>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
