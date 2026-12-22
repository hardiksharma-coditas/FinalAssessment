import { useState } from 'react';
import { api } from '../api.js';
import { ACTION_STATUS_LABELS, ACTION_TYPE_LABELS } from '../format.js';
import { FieldError } from './Feedback.jsx';

/** Action items table; editors can add items and toggle Open/Done (SPEC-006). */
export function ActionItems({ incident, users, currentUser, canEdit, onMutate }) {
  return (
    <section className="card">
      <h2>Action items</h2>
      {incident.actions.length === 0 ? (
        <p className="empty">No action items yet</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Owner</th>
              <th>Type</th>
              <th>Status</th>
              {canEdit && <th aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {incident.actions.map((a) => (
              <tr key={a.id} className={a.status === 'DONE' ? 'done' : undefined}>
                <td>{a.description}</td>
                <td>{a.owner.name}</td>
                <td>{ACTION_TYPE_LABELS[a.type]}</td>
                <td>
                  <span className={`tag action-${a.status.toLowerCase()}`}>
                    {ACTION_STATUS_LABELS[a.status]}
                  </span>
                </td>
                {canEdit && (
                  <td>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        onMutate(() =>
                          api.setActionStatus(
                            incident.id,
                            a.id,
                            a.status === 'OPEN' ? 'DONE' : 'OPEN',
                          ),
                        )
                      }
                    >
                      {a.status === 'OPEN' ? 'Mark done' : 'Reopen'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canEdit && (
        <AddActionForm
          incidentId={incident.id}
          users={users}
          currentUser={currentUser}
          onMutate={onMutate}
        />
      )}
    </section>
  );
}

function AddActionForm({ incidentId, users, currentUser, onMutate }) {
  const defaultOwner = users.some((u) => u.id === currentUser.id) ? String(currentUser.id) : '';
  const [description, setDescription] = useState('');
  // null = not chosen yet: follow the default, which appears once users have loaded.
  const [chosenOwner, setOwnerId] = useState(null);
  const ownerId = chosenOwner ?? defaultOwner;
  const [type, setType] = useState('MITIGATION');
  const [fields, setFields] = useState({});

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = await onMutate(() =>
      api.addAction(incidentId, { description, ownerId: Number(ownerId) || null, type }),
    );
    setFields(errors ?? {});
    if (!errors) setDescription('');
  };

  return (
    <form className="add-action" onSubmit={handleSubmit} noValidate>
      <h3>Add action item</h3>
      <div className="inline-form">
        <label>
          Description{' '}
          <input
            value={description}
            maxLength={500}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label>
          Owner{' '}
          <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            <option value="">Choose…</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type{' '}
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(ACTION_TYPE_LABELS).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit">Add</button>
      </div>
      <FieldError message={fields.description} />
      <FieldError message={fields.ownerId} />
      <FieldError message={fields.type} />
    </form>
  );
}
