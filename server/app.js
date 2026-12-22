import express from 'express';
import { JSON_BODY_LIMIT } from './constants.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { loadUser } from './middleware/session.js';
import { incidentRoutes } from './routes/incidents.js';
import { metaRoutes } from './routes/meta.js';
import { postmortemRoutes } from './routes/postmortems.js';
import { statusRoutes } from './routes/status.js';
import { sessionRoutes } from './routes/session.js';

/**
 * Builds the Express app without side effects (no DB opening, no listening),
 * so tests can create it with an in-memory DB and a fake clock.
 * Protected routes add `requireUser` themselves, so public routes and 404s need no session.
 */
export function createApp({ db, now = () => new Date() }) {
  const app = express();
  app.locals.db = db;
  app.locals.now = now;

  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use('/api', loadUser(db));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use('/api', sessionRoutes(db, now));
  app.use('/api', metaRoutes(db));
  app.use('/api', statusRoutes(db));
  app.use('/api', postmortemRoutes(db, now));
  app.use('/api', incidentRoutes(db, now));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
