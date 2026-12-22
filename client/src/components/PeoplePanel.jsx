import { useState } from 'react';
import { api } from '../api.js';
import { ROLE_LABELS } from '../format.js';

/** IC and responders; assignment controls only for editors. `users` = assignable users. */
export function PeoplePanel({ incident, users, canEdit, onMutate }) {
  const [toAdd, setToAdd] = useState('');
  const candidates = users.filter((u) => !incident.responders.some((r) => r.id === u.id));

  const changeIc = (value) => onMutate(() => api.setIc(incident.id, value ? Number(value) : null));

  const addResponder = async (event) => {
    event.preventDefault();
    if (!toAdd) return;
    const fields = await onMutate(() => api.addResponder(incident.id, Number(toAdd)));
    if (!fields) setToAdd('');
  };

  return (
    <section className="card">
      <h2>People</h2>
      <div className="field-row">
        <span className="label">Incident commander</span>
        {canEdit ? (
          <select
            aria-label="Incident commander"
            value={incident.ic?.id ?? ''}
            onChange={(e) => changeIc(e.target.value)}
          >
            <option value="">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        ) : (
          <span>{incident.ic?.name ?? 'Unassigned'}</span>
        )}
      </div>

      <div className="field-row">
        <span className="label">Responders</span>
        {incident.responders.length === 0 ? (
          <span className="muted">None</span>
        ) : (
          <ul className="people">
            {incident.responders.map((r) => (
              <li key={r.id}>
                {r.name} <span className="muted">({ROLE_LABELS[r.role]})</span>
                {canEdit && (
                  <button
                    type="button"
                    className="link-button"
                    aria-label={`Remove ${r.name}`}
                    onClick={() => onMutate(() => api.removeResponder(incident.id, r.id))}
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {canEdit && candidates.length > 0 && (
        <form className="inline-form" onSubmit={addResponder}>
          <select
            aria-label="Responder to add"
            value={toAdd}
            onChange={(e) => setToAdd(e.target.value)}
          >
            <option value="">Choose a person…</option>
            {candidates.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <button type="submit" className="secondary" disabled={!toAdd}>
            Add responder
          </button>
        </form>
      )}
    </section>
  );
}
