import { Router } from 'express';
import { createIncidentQueries } from '../incidentQueries.js';
import { parseId } from '../validation.js';

// Public, read-only stakeholder views (SPEC-005). No session needed.
// Responses are built from an explicit field list so internal updates, notes, actions and
// user names can never leak.
export function statusRoutes(db) {
  const router = Router();
  const q = createIncidentQueries(db);

  const stmt = {
    active: db.prepare(
      `SELECT id, title, severity, status FROM incidents
        WHERE status <> 'RESOLVED'
        ORDER BY severity, declared_at DESC, id DESC`,
    ),
    stakeholderUpdates: db.prepare(
      `SELECT message, created_at FROM timeline_entries
        WHERE incident_id = ? AND kind = 'update' AND visibility = 'STAKEHOLDER'
        ORDER BY created_at DESC, id DESC`,
    ),
  };

  const updatesOf = (id) =>
    stmt.stakeholderUpdates.all(id).map((u) => ({ text: u.message, createdAt: u.created_at }));

  router.get('/status', (req, res) => {
    res.json(
      stmt.active.all().map((row) => ({
        id: row.id,
        title: row.title,
        severity: row.severity,
        status: row.status,
        latestUpdate: updatesOf(row.id)[0] ?? null,
      })),
    );
  });

  router.get('/status/:id', (req, res) => {
    const row = q.getRow(parseId(req.params.id));
    res.json({
      id: row.id,
      title: row.title,
      severity: row.severity,
      status: row.status,
      services: q.services(row.id),
      declaredAt: row.declared_at,
      resolvedAt: row.resolved_at,
      updates: updatesOf(row.id),
    });
  });

  return router;
}
