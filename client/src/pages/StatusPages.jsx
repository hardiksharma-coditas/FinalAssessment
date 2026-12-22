import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import { ErrorBanner, LoadState } from '../components/Feedback.jsx';
import { formatDateTime } from '../format.js';
import { useFreshData } from '../hooks/useFreshData.js';

// Read-only stakeholder views (SPEC-005). Reachable without logging in; no edit controls.

export function StatusOverviewPage() {
  const location = useLocation();
  const { data, error, loading } = useFreshData(() => api.statusOverview(), [location.key]);

  if (!data) return <LoadState error={error} loading={loading} />;

  return (
    <section>
      <h1>Service status</h1>
      <ErrorBanner error={error} />
      {data.length === 0 ? (
        <p className="all-clear">All systems operational — no active incidents</p>
      ) : (
        <ul className="status-list">
          {data.map((incident) => (
            <li key={incident.id} className="card">
              <div className="status-row">
                <Link to={`/status/${incident.id}`}>{incident.title}</Link>
                <SeverityBadge severity={incident.severity} />
                <StatusBadge status={incident.status} />
              </div>
              {incident.latestUpdate ? (
                <p>
                  <time className="muted" dateTime={incident.latestUpdate.createdAt}>
                    {formatDateTime(incident.latestUpdate.createdAt)}
                  </time>{' '}
                  — {incident.latestUpdate.text}
                </p>
              ) : (
                <p className="muted">No updates yet</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StatusPage() {
  const { id } = useParams();
  const location = useLocation();
  const { data, error, loading } = useFreshData(() => api.statusPage(id), [id, location.key]);

  if (!data) {
    return (
      <LoadState
        error={error}
        loading={loading}
        notFoundText="Incident not found"
        backTo="/status"
        backLabel="Back to status overview"
      />
    );
  }

  const lastUpdated = data.updates[0]?.createdAt ?? data.declaredAt;

  return (
    <article>
      <ErrorBanner error={error} />
      <h1>{data.title}</h1>
      <div className="badges">
        <SeverityBadge severity={data.severity} />
        <StatusBadge status={data.status} />
      </div>
      <dl className="facts">
        <dt>Affected services</dt>
        <dd>{data.services.map((s) => s.name).join(', ')}</dd>
        <dt>Last updated</dt>
        <dd>{formatDateTime(lastUpdated)}</dd>
      </dl>
      <h2>Updates</h2>
      {data.updates.length === 0 ? (
        <p className="empty">No updates yet</p>
      ) : (
        <ol className="timeline">
          {data.updates.map((u, i) => (
            <li key={`${u.createdAt}-${i}`} className="entry">
              <time className="muted" dateTime={u.createdAt}>
                {formatDateTime(u.createdAt)}
              </time>
              <p className="entry-message">{u.text}</p>
            </li>
          ))}
        </ol>
      )}
      <p>
        <Link to="/status">All active incidents</Link>
      </p>
    </article>
  );
}
