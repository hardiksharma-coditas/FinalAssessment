import { Router } from 'express';

export function metaRoutes(db) {
  const router = Router();
  const listServices = db.prepare('SELECT id, name, team FROM services ORDER BY name');

  router.get('/services', (req, res) => {
    res.json(listServices.all());
  });

  return router;
}
