import { Router } from 'express';
import { createIncidentQueries } from '../incidentQueries.js';
import { HttpError, NotFoundError } from '../middleware/errors.js';
import { requireUser } from '../middleware/session.js';
import { assertCanEdit, canEdit } from '../permissions.js';
import { parseId, validatePostmortem } from '../validation.js';

// SPEC-007. Only the four free-text sections are stored; the rest is computed from the
// incident when read, so it always matches current data. No timeline entries are written.
export function postmortemRoutes(db, now) {
  const router = Router();
  const q = createIncidentQueries(db);

  const stmt = {
    get: db.prepare(
      `SELECT p.*, u.name AS created_by_name FROM postmortems p
         JOIN users u ON u.id = p.created_by WHERE p.incident_id = ?`,
    ),
    insert: db.prepare(
      `INSERT INTO postmortems (incident_id, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
    ),
    update: db.prepare(
      `UPDATE postmortems SET impact = ?, root_cause = ?, went_well = ?, to_improve = ?,
              updated_at = ? WHERE incident_id = ?`,
    ),
  };

  function load(req) {
    const row = q.getRow(parseId(req.params.id));
    return { row, access: q.accessOf(row) };
  }

  function requirePostmortem(incidentId) {
    const pm = stmt.get.get(incidentId);
    if (!pm) throw new NotFoundError('Postmortem not found');
    return pm;
  }

  function toJson(row, access, pm, user) {
    return {
      incidentId: row.id,
      summary: { title: row.title, description: row.description },
      severity: row.severity,
      services: q.services(row.id),
      startedAt: row.declared_at,
      resolvedAt: row.resolved_at,
      durationMs: q.durationMs(row.declared_at, row.resolved_at),
      timeline: q.timeline(row.id),
      actions: q.actions(row.id),
      sections: {
        impact: pm.impact,
        rootCause: pm.root_cause,
        wentWell: pm.went_well,
        toImprove: pm.to_improve,
      },
      createdBy: { id: pm.created_by, name: pm.created_by_name },
      createdAt: pm.created_at,
      updatedAt: pm.updated_at,
      permissions: { canEdit: canEdit(user, access) },
    };
  }

  router.use('/incidents/:id/postmortem', requireUser);

  router.post('/incidents/:id/postmortem', (req, res) => {
    const { row, access } = load(req);
    assertCanEdit(req.user, access);
    if (row.status !== 'RESOLVED') {
      throw new HttpError(409, 'Incident must be resolved before creating a postmortem');
    }
    if (stmt.get.get(row.id)) throw new HttpError(409, 'Postmortem already exists');

    const at = now().toISOString();
    stmt.insert.run(row.id, req.user.id, at, at);
    res.status(201).json(toJson(row, access, stmt.get.get(row.id), req.user));
  });

  router.get('/incidents/:id/postmortem', (req, res) => {
    const { row, access } = load(req);
    res.json(toJson(row, access, requirePostmortem(row.id), req.user));
  });

  router.put('/incidents/:id/postmortem', (req, res) => {
    const { row, access } = load(req);
    requirePostmortem(row.id);
    const s = validatePostmortem(req.body);
    assertCanEdit(req.user, access);

    stmt.update.run(s.impact, s.rootCause, s.wentWell, s.toImprove, now().toISOString(), row.id);
    res.json(toJson(row, access, stmt.get.get(row.id), req.user));
  });

  return router;
}
