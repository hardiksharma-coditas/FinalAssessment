import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { SeverityBadge, StatusBadge } from '../components/Badges.jsx';
import { ErrorBanner, LoadState } from '../components/Feedback.jsx';
import { formatDateTime, formatDuration, SEVERITIES, STATUSES, STATUS_LABELS } from '../format.js';
import { useFreshData } from '../hooks/useFreshData.js';
import { useSession } from '../session.js';

export function IncidentListPage() {
  const { user } = useSession();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const severity = params.get('severity') ?? '';
  const { data, error, loading } = useFreshData(
    () => api.listIncidents({ status, severity }),
    [status, severity, location.key],
  );

  const setFilter = (name, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  };

  const filtered = Boolean(status || severity);

  return (
    <section>
      <div className="page-title">
        <h1>Incidents</h1>
        {user.role !== 'STAKEHOLDER' && (
          <Link className="button" to="/incidents/new">
            Declare incident
          </Link>
        )}
      </div>

      <div className="filters">
        <label>
          Status{' '}
          <select value={status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Severity{' '}
          <select value={severity} onChange={(e) => setFilter('severity', e.target.value)}>
            <option value="">All</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {data ? (
        <>
          <ErrorBanner error={error} />
          {data.length === 0 ? (
            <p className="empty">
              {filtered ? 'No incidents match these filters' : 'No incidents yet'}
            </p>
          ) : (
            <IncidentTable incidents={data} />
          )}
        </>
      ) : (
        <LoadState error={error} loading={loading} />
      )}
    </section>
  );
}

function IncidentTable({ incidents }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Title</th>
          <th>Severity</th>
          <th>Status</th>
          <th>Services</th>
          <th>IC</th>
          <th>Declared</th>
          <th>Time to resolve</th>
        </tr>
      </thead>
      <tbody>
        {incidents.map((incident) => (
          <tr key={incident.id}>
            <td>
              <Link to={`/incidents/${incident.id}`}>{incident.title}</Link>
            </td>
            <td>
              <SeverityBadge severity={incident.severity} />
            </td>
            <td>
              <StatusBadge status={incident.status} />
            </td>
            <td>{incident.services.map((s) => s.name).join(', ')}</td>
            <td>{incident.ic?.name ?? 'Unassigned'}</td>
            <td>{formatDateTime(incident.declaredAt)}</td>
            <td>{formatDuration(incident.timeToResolveMs)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
