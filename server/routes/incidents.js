import { Router } from 'express';
import { createIncidentQueries } from '../incidentQueries.js';
import { NotFoundError } from '../middleware/errors.js';
import { requireUser } from '../middleware/session.js';
import {
  assertCanEdit,
  assertCanPostUpdate,
  assertNotStakeholder,
  isResponder,
} from '../permissions.js';
import { addTimelineEntry, messages } from '../timeline.js';
import {
  parseId,
  validateAction,
  validateActionStatus,
  validateAssignee,
  validateDeclare,
  validateIncidentPatch,
  validateListFilters,
  validateNote,
  validateUpdate,
} from '../validation.js';

export function incidentRoutes(db, now) {
  const router = Router();
  const q = createIncidentQueries(db);

  const stmt = {
    serviceIds: db.prepare('SELECT id FROM services'),
    user: db.prepare('SELECT id, name, role FROM users WHERE id = ?'),
    insertIncident: db.prepare(
      `INSERT INTO incidents (title, description, severity, status, declared_by, declared_at)
       VALUES (?, ?, ?, 'INVESTIGATING', ?, ?)`,
    ),
    linkService: db.prepare(
      'INSERT INTO incident_services (incident_id, service_id) VALUES (?, ?)',
    ),
    addResponder: db.prepare(
      'INSERT INTO incident_responders (incident_id, user_id) VALUES (?, ?)',
    ),
    removeResponder: db.prepare(
      'DELETE FROM incident_responders WHERE incident_id = ? AND user_id = ?',
    ),
    setStatus: db.prepare('UPDATE incidents SET status = ?, resolved_at = ? WHERE id = ?'),
    setSeverity: db.prepare('UPDATE incidents SET severity = ? WHERE id = ?'),
    setIc: db.prepare('UPDATE incidents SET ic_user_id = ? WHERE id = ?'),
    insertAction: db.prepare(
      `INSERT INTO action_items (incident_id, description, owner_user_id, type, status, created_at)
       VALUES (?, ?, ?, ?, 'OPEN', ?)`,
    ),
    action: db.prepare('SELECT * FROM action_items WHERE id = ? AND incident_id = ?'),
    setActionStatus: db.prepare('UPDATE action_items SET status = ? WHERE id = ?'),
  };

  const findUser = (id) => stmt.user.get(id);
  const stamp = () => now().toISOString();

  /** Loads the incident named by `:id` (404 if missing) with its permission inputs. */
  function loadIncident(req) {
    const row = q.getRow(parseId(req.params.id));
    return { row, access: q.accessOf(row) };
  }

  /** Runs `change` in one transaction, then answers with the refreshed detail. */
  function commit(req, res, status, incidentId, change) {
    db.transaction(change)();
    res.status(status).json(q.detail(incidentId, req.user));
  }

  router.use('/incidents', requireUser);

  router.get('/incidents', (req, res) => {
    res.json(q.list(validateListFilters(req.query)));
  });

  router.post('/incidents', (req, res) => {
    const knownServiceIds = new Set(stmt.serviceIds.all().map((s) => s.id));
    const input = validateDeclare(req.body, knownServiceIds);
    assertNotStakeholder(req.user);

    const at = stamp();
    let id;
    db.transaction(() => {
      id = Number(
        stmt.insertIncident.run(input.title, input.description, input.severity, req.user.id, at)
          .lastInsertRowid,
      );
      for (const serviceId of input.serviceIds) stmt.linkService.run(id, serviceId);
      // The declarer becomes a responder so they can keep working on it (A-010).
      stmt.addResponder.run(id, req.user.id);
      addTimelineEntry(db, {
        incidentId: id,
        kind: 'declared',
        actor: req.user,
        message: messages.declared(req.user.name, input.severity, input.title),
        at,
      });
    })();
    res.status(201).json({ incident: q.detail(id, req.user) });
  });

  router.get('/incidents/:id', (req, res) => {
    const { row } = loadIncident(req);
    res.json(q.detail(row.id, req.user));
  });

  router.patch('/incidents/:id', (req, res) => {
    const { row, access } = loadIncident(req);
    const { status, severity } = validateIncidentPatch(req.body);
    assertCanEdit(req.user, access);

    const at = stamp();
    commit(req, res, 200, row.id, () => {
      // Status first when both are sent (SPEC-004); same-value changes write nothing.
      if (status !== undefined && status !== row.status) {
        stmt.setStatus.run(status, status === 'RESOLVED' ? at : null, row.id);
        addTimelineEntry(db, {
          incidentId: row.id,
          kind: 'status_changed',
          actor: req.user,
          message: messages.statusChanged(req.user.name, row.status, status),
          at,
        });
      }
      if (severity !== undefined && severity !== row.severity) {
        stmt.setSeverity.run(severity, row.id);
        addTimelineEntry(db, {
          incidentId: row.id,
          kind: 'severity_changed',
          actor: req.user,
          message: messages.severityChanged(req.user.name, row.severity, severity),
          at,
        });
      }
    });
  });

  router.put('/incidents/:id/ic', (req, res) => {
    const { row, access } = loadIncident(req);
    const ic = validateAssignee(req.body?.userId, findUser, { allowNull: true });
    assertCanEdit(req.user, access);

    const newId = ic ? ic.id : null;
    commit(req, res, 200, row.id, () => {
      if (newId === row.ic_user_id) return;
      stmt.setIc.run(newId, row.id);
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'ic_changed',
        actor: req.user,
        message: ic
          ? messages.icAssigned(req.user.name, ic.name)
          : messages.icRemoved(req.user.name, row.ic_name),
        at: stamp(),
      });
    });
  });

  router.post('/incidents/:id/responders', (req, res) => {
    const { row, access } = loadIncident(req);
    const responder = validateAssignee(req.body?.userId, findUser);
    assertCanEdit(req.user, access);

    commit(req, res, 200, row.id, () => {
      if (isResponder(responder, access)) return;
      stmt.addResponder.run(row.id, responder.id);
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'responder_added',
        actor: req.user,
        message: messages.responderAdded(req.user.name, responder.name),
        at: stamp(),
      });
    });
  });

  router.delete('/incidents/:id/responders/:userId', (req, res) => {
    const { row, access } = loadIncident(req);
    assertCanEdit(req.user, access);
    const userId = parseId(req.params.userId);
    if (userId === null || !access.responderIds.includes(userId)) {
      throw new NotFoundError('Not a responder');
    }

    commit(req, res, 200, row.id, () => {
      stmt.removeResponder.run(row.id, userId);
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'responder_removed',
        actor: req.user,
        message: messages.responderRemoved(req.user.name, findUser(userId).name),
        at: stamp(),
      });
    });
  });

  router.post('/incidents/:id/join', (req, res) => {
    const { row, access } = loadIncident(req);
    assertNotStakeholder(req.user);

    commit(req, res, 200, row.id, () => {
      if (isResponder(req.user, access)) return;
      stmt.addResponder.run(row.id, req.user.id);
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'responder_added',
        actor: req.user,
        message: messages.joined(req.user.name),
        at: stamp(),
      });
    });
  });

  router.post('/incidents/:id/notes', (req, res) => {
    const { row, access } = loadIncident(req);
    const { text } = validateNote(req.body);
    assertCanEdit(req.user, access);

    commit(req, res, 201, row.id, () => {
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'note',
        actor: req.user,
        message: text,
        at: stamp(),
      });
    });
  });

  router.post('/incidents/:id/updates', (req, res) => {
    const { row, access } = loadIncident(req);
    const { text, visibility } = validateUpdate(req.body);
    assertCanPostUpdate(req.user, access);

    commit(req, res, 201, row.id, () => {
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'update',
        actor: req.user,
        message: text,
        visibility,
        at: stamp(),
      });
    });
  });

  router.post('/incidents/:id/actions', (req, res) => {
    const { row, access } = loadIncident(req);
    const { description, type } = validateAction(req.body);
    const owner = validateAssignee(req.body?.ownerId, findUser, { field: 'ownerId' });
    assertCanEdit(req.user, access);

    const at = stamp();
    commit(req, res, 201, row.id, () => {
      stmt.insertAction.run(row.id, description, owner.id, type, at);
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: 'action_added',
        actor: req.user,
        message: messages.actionAdded(req.user.name, type, owner.name, description),
        at,
      });
    });
  });

  router.patch('/incidents/:id/actions/:actionId', (req, res) => {
    const { row, access } = loadIncident(req);
    const actionId = parseId(req.params.actionId);
    const action = actionId === null ? undefined : stmt.action.get(actionId, row.id);
    if (!action) throw new NotFoundError('Action item not found');
    const { status } = validateActionStatus(req.body);
    assertCanEdit(req.user, access);

    commit(req, res, 200, row.id, () => {
      if (status === action.status) return;
      stmt.setActionStatus.run(status, action.id);
      const done = status === 'DONE';
      addTimelineEntry(db, {
        incidentId: row.id,
        kind: done ? 'action_done' : 'action_reopened',
        actor: req.user,
        message: done
          ? messages.actionDone(req.user.name, action.description)
          : messages.actionReopened(req.user.name, action.description),
        at: stamp(),
      });
    });
  });

  return router;
}
