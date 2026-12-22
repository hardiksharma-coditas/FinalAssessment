import express from 'express';
import { JSON_BODY_LIMIT } from './constants.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { metaRoutes } from './routes/meta.js';

/**
 * Builds the Express app without side effects (no DB opening, no listening),
 * so tests can create it with an in-memory DB and a fake clock.
 */
export function createApp({ db, now = () => new Date() }) {
  const app = express();
  app.locals.db = db;
  app.locals.now = now;

  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use('/api', metaRoutes(db));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
