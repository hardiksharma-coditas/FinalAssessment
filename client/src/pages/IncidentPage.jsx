import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { ActionItems } from '../components/ActionItems.jsx';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import { ErrorBanner, LoadState } from '../components/Feedback.jsx';
import { PeoplePanel } from '../components/PeoplePanel.jsx';
import { StatusSeverityControls } from '../components/StatusSeverityControls.jsx';
import { NoteForm, UpdateForm } from '../components/TextPostForms.jsx';
import { Timeline } from '../components/Timeline.jsx';
import { formatDateTime, formatDuration } from '../format.js';
import { useFreshData } from '../hooks/useFreshData.js';
import { useSession } from '../session.js';

export function IncidentPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useSession();
  const {
    data: incident,
    error,
    loading,
    setData,
  } = useFreshData(() => api.getIncident(id), [id, location.key]);
  const users = useFreshData(() => api.listUsers(), [location.key]);
  const [actionError, setActionError] = useState(null);

  /**
   * Runs a mutation and replaces page state with the incident it returns (REQ-F-019).
   * Resolves to null on success, or the field errors (possibly empty) on failure.
   */
  const mutate = async (call) => {
    setActionError(null);
    try {
      setData(await call());
      return null;
    } catch (err) {
      if (err.fields) return err.fields;
      setActionError(err);
      return {};
    }
  };

  const createPostmortem = async () => {
    setActionError(null);
    try {
      await api.createPostmortem(id);
      navigate(`/incidents/${id}/postmortem`);
    } catch (err) {
      setActionError(err);
    }
  };

  if (!incident) {
    return (
      <LoadState
        error={error}
        loading={loading}
        notFoundText="Incident not found"
        backTo="/incidents"
        backLabel="Back to incidents"
      />
    );
  }

  const { canEdit, canPostUpdate, canJoin } = incident.permissions;
  const assignable = (users.data ?? []).filter((u) => u.role !== 'STAKEHOLDER');
  const canCreatePostmortem = incident.status === 'RESOLVED' && canEdit && !incident.hasPostmortem;

  return (
    <article className="incident">
      <ErrorBanner error={error} />
      <header className="incident-header">
        <h1>{incident.title}</h1>
        <div className="badges">
          <SeverityBadge severity={incident.severity} />
          <StatusBadge status={incident.status} />
        </div>
        <dl className="facts">
          <dt>Services</dt>
          <dd>{incident.services.map((s) => s.name).join(', ')}</dd>
          <dt>Declared</dt>
          <dd>
            {formatDateTime(incident.declaredAt)} by {incident.declaredBy.name}
          </dd>
          {incident.resolvedAt && (
            <>
              <dt>Resolved</dt>
              <dd>
                {formatDateTime(incident.resolvedAt)} (after{' '}
                {formatDuration(incident.timeToResolveMs)})
              </dd>
            </>
          )}
        </dl>
        <p className="description">{incident.description}</p>
        <div className="header-actions">
          <Link to={`/status/${incident.id}`}>Status page</Link>
          {incident.hasPostmortem && (
            <Link to={`/incidents/${incident.id}/postmortem`}>View postmortem</Link>
          )}
          {canCreatePostmortem && (
            <button type="button" onClick={createPostmortem}>
              Create postmortem
            </button>
          )}
          {canJoin && (
            <button type="button" onClick={() => mutate(() => api.join(incident.id))}>
              Join as responder
            </button>
          )}
        </div>
        <ErrorBanner error={actionError} />
      </header>

      <div className="incident-grid">
        <div className="column">
          <PeoplePanel incident={incident} users={assignable} canEdit={canEdit} onMutate={mutate} />
          {canEdit && <StatusSeverityControls incident={incident} onMutate={mutate} />}
          {canPostUpdate && <UpdateForm incidentId={incident.id} onMutate={mutate} />}
          <ActionItems
            incident={incident}
            users={assignable}
            currentUser={user}
            canEdit={canEdit}
            onMutate={mutate}
          />
          {canEdit && <NoteForm incidentId={incident.id} onMutate={mutate} />}
        </div>
        <section className="card column">
          <h2>Timeline</h2>
          <Timeline entries={incident.timeline} />
        </section>
      </div>
    </article>
  );
}
