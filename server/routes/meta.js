import { Router } from 'express';
import { requireUser } from '../middleware/session.js';

export function metaRoutes(db) {
  const router = Router();
  const listServices = db.prepare('SELECT id, name, team FROM services ORDER BY name');
  const listUsers = db.prepare('SELECT id, name, role FROM users ORDER BY name, id');

  router.get('/services', requireUser, (req, res) => {
    res.json(listServices.all());
  });

  // Every known user (A-007), for the IC / responder / action-owner pickers.
  router.get('/users', requireUser, (req, res) => {
    res.json(listUsers.all());
  });

  return router;
}
