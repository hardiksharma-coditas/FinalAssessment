import { useState } from 'react';
import { api } from '../api.js';
import { FieldError } from './Feedback.jsx';

/** Shared submit logic: clear on success, show field errors otherwise. */
function useTextPost(post) {
  const [text, setText] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event, ...args) => {
    event.preventDefault();
    setBusy(true);
    const errors = await post(text, ...args);
    setFields(errors ?? {});
    if (!errors) setText('');
    setBusy(false);
  };

  return { text, setText, fields, busy, submit };
}

export function NoteForm({ incidentId, onMutate }) {
  const form = useTextPost((text) => onMutate(() => api.addNote(incidentId, text)));

  return (
    <section className="card">
      <h2>Add note</h2>
      <form onSubmit={form.submit} noValidate>
        <label htmlFor="note-text" className="visually-hidden">
          Note
        </label>
        <textarea
          id="note-text"
          rows={2}
          maxLength={2000}
          value={form.text}
          onChange={(e) => form.setText(e.target.value)}
          placeholder="What did you find or do?"
        />
        <FieldError message={form.fields.text} />
        <button type="submit" disabled={form.busy}>
          Add note
        </button>
      </form>
    </section>
  );
}

export function UpdateForm({ incidentId, onMutate }) {
  const [visibility, setVisibility] = useState('INTERNAL');
  const form = useTextPost((text) => onMutate(() => api.postUpdate(incidentId, text, visibility)));

  return (
    <section className="card">
      <h2>Post update</h2>
      <form onSubmit={form.submit} noValidate>
        <label htmlFor="update-text" className="visually-hidden">
          Update
        </label>
        <textarea
          id="update-text"
          rows={3}
          maxLength={2000}
          value={form.text}
          onChange={(e) => form.setText(e.target.value)}
          placeholder="Describe the current situation"
        />
        <FieldError message={form.fields.text} />
        <fieldset className="inline">
          <legend>Visible to</legend>
          <label className="inline">
            <input
              type="radio"
              name="visibility"
              checked={visibility === 'INTERNAL'}
              onChange={() => setVisibility('INTERNAL')}
            />
            Internal (responders only)
          </label>
          <label className="inline">
            <input
              type="radio"
              name="visibility"
              checked={visibility === 'STAKEHOLDER'}
              onChange={() => setVisibility('STAKEHOLDER')}
            />
            Stakeholder (shown on status page)
          </label>
        </fieldset>
        <FieldError message={form.fields.visibility} />
        <button type="submit" disabled={form.busy}>
          Post update
        </button>
      </form>
    </section>
  );
}
