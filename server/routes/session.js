import { Router } from 'express';
import { requireUser } from '../middleware/session.js';
import { validateLogin } from '../validation.js';

export function sessionRoutes(db, now) {
  const router = Router();
  // A guest identity is name + role (A-008): same name with another role is another user.
  const findUser = db.prepare(
    'SELECT id, name, role FROM users WHERE lower(name) = lower(?) AND role = ? ORDER BY id LIMIT 1',
  );
  const insertUser = db.prepare('INSERT INTO users (name, role, created_at) VALUES (?, ?, ?)');

  router.post('/session', (req, res) => {
    const { name, role } = validateLogin(req.body);

    const existing = findUser.get(name, role);
    if (existing) return res.status(200).json({ user: existing });

    const id = Number(insertUser.run(name, role, now().toISOString()).lastInsertRowid);
    return res.status(201).json({ user: { id, name, role } });
  });

  router.get('/me', requireUser, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
