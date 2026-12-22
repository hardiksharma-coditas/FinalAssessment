import { NotFoundError } from './middleware/errors.js';
import { permissionsFor } from './permissions.js';

// Read model shared by the incident, status and postmortem routes.
// The only place where incident-related snake_case columns are mapped to camelCase API fields.

const durationMs = (from, to) => (to ? new Date(to).getTime() - new Date(from).getTime() : null);

const person = (id, name) => (id == null ? null : { id, name });

export function createIncidentQueries(db) {
  const stmt = {
    incident: db.prepare(
      `SELECT i.*, ic.name AS ic_name, d.name AS declared_by_name
         FROM incidents i
         LEFT JOIN users ic ON ic.id = i.ic_user_id
         JOIN users d ON d.id = i.declared_by
        WHERE i.id = ?`,
    ),
    list: db.prepare(
      `SELECT i.id, i.title, i.severity, i.status, i.ic_user_id, ic.name AS ic_name,
              i.declared_at, i.resolved_at
         FROM incidents i
         LEFT JOIN users ic ON ic.id = i.ic_user_id
        WHERE (@status IS NULL OR i.status = @status)
          AND (@severity IS NULL OR i.severity = @severity)
        ORDER BY CASE WHEN i.status = 'RESOLVED' THEN 1 ELSE 0 END, i.declared_at DESC, i.id DESC`,
    ),
    services: db.prepare(
      `SELECT s.id, s.name FROM incident_services x JOIN services s ON s.id = x.service_id
        WHERE x.incident_id = ? ORDER BY s.name`,
    ),
    allServices: db.prepare(
      `SELECT x.incident_id, s.id, s.name FROM incident_services x
         JOIN services s ON s.id = x.service_id ORDER BY s.name`,
    ),
    responders: db.prepare(
      `SELECT u.id, u.name, u.role FROM incident_responders r JOIN users u ON u.id = r.user_id
        WHERE r.incident_id = ? ORDER BY u.name, u.id`,
    ),
    timeline: db.prepare(
      `SELECT t.id, t.kind, t.actor_user_id, u.name AS actor_name, t.message, t.visibility,
              t.created_at
         FROM timeline_entries t JOIN users u ON u.id = t.actor_user_id
        WHERE t.incident_id = ? ORDER BY t.created_at, t.id`,
    ),
    actions: db.prepare(
      `SELECT a.id, a.description, a.owner_user_id, u.name AS owner_name, a.type, a.status,
              a.created_at
         FROM action_items a JOIN users u ON u.id = a.owner_user_id
        WHERE a.incident_id = ?
        ORDER BY CASE WHEN a.status = 'OPEN' THEN 0 ELSE 1 END, a.created_at, a.id`,
    ),
    hasPostmortem: db.prepare('SELECT 1 FROM postmortems WHERE incident_id = ?'),
  };

  function getRow(id) {
    const row = id === null ? undefined : stmt.incident.get(id);
    if (!row) throw new NotFoundError('Incident not found');
    return row;
  }

  /** `{ icUserId, responderIds }`, the shape permissions.js expects. */
  function accessOf(row) {
    return {
      icUserId: row.ic_user_id,
      responderIds: stmt.responders.all(row.id).map((r) => r.id),
    };
  }

  const services = (id) => stmt.services.all(id);

  const timeline = (id) =>
    stmt.timeline.all(id).map((t) => ({
      id: t.id,
      kind: t.kind,
      actor: person(t.actor_user_id, t.actor_name),
      message: t.message,
      visibility: t.visibility,
      createdAt: t.created_at,
    }));

  const actions = (id) =>
    stmt.actions.all(id).map((a) => ({
      id: a.id,
      description: a.description,
      owner: person(a.owner_user_id, a.owner_name),
      type: a.type,
      status: a.status,
      createdAt: a.created_at,
    }));

  /** Full incident detail (SPEC-004) with permissions for `user`. */
  function detail(id, user) {
    const row = getRow(id);
    const responders = stmt.responders.all(id);
    const access = { icUserId: row.ic_user_id, responderIds: responders.map((r) => r.id) };
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      severity: row.severity,
      status: row.status,
      services: services(id),
      ic: person(row.ic_user_id, row.ic_name),
      responders,
      declaredBy: person(row.declared_by, row.declared_by_name),
      declaredAt: row.declared_at,
      resolvedAt: row.resolved_at,
      timeToResolveMs: durationMs(row.declared_at, row.resolved_at),
      timeline: timeline(id),
      actions: actions(id),
      hasPostmortem: Boolean(stmt.hasPostmortem.get(id)),
      permissions: permissionsFor(user, access),
    };
  }

  /** List rows (SPEC-003); services fetched in one query to stay fast with many incidents. */
  function list({ status, severity }) {
    const servicesByIncident = new Map();
    for (const s of stmt.allServices.all()) {
      if (!servicesByIncident.has(s.incident_id)) servicesByIncident.set(s.incident_id, []);
      servicesByIncident.get(s.incident_id).push({ id: s.id, name: s.name });
    }
    return stmt.list.all({ status, severity }).map((row) => ({
      id: row.id,
      title: row.title,
      severity: row.severity,
      status: row.status,
      services: servicesByIncident.get(row.id) ?? [],
      ic: person(row.ic_user_id, row.ic_name),
      declaredAt: row.declared_at,
      resolvedAt: row.resolved_at,
      timeToResolveMs: durationMs(row.declared_at, row.resolved_at),
    }));
  }

  return { getRow, accessOf, services, timeline, actions, detail, list, durationMs };
}
