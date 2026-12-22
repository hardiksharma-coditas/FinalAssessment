import request from 'supertest';
import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';

export const FIXED_TIME = new Date('2026-12-22T10:00:00.000Z');

/** A clock tests can move forward: `clock.advance(ms)`. */
export function makeClock(start = FIXED_TIME) {
  let current = start.getTime();
  const now = () => new Date(current);
  now.advance = (ms) => {
    current += ms;
  };
  return now;
}

/** Fresh seeded in-memory DB + app sharing one fake clock. */
export function makeTestApp() {
  const now = makeClock();
  const db = openDb(':memory:', { now });
  const app = createApp({ db, now });
  return { app, db, now };
}

/** Seeded team member by name, e.g. `seededUser(db, 'Priya Shah')`. */
export function seededUser(db, name) {
  return db.prepare('SELECT id, name, role FROM users WHERE name = ?').get(name);
}

/** Inserts a user directly (bypassing the API) and returns `{ id, name, role }`. */
export function createUser(db, name, role) {
  const id = Number(
    db
      .prepare('INSERT INTO users (name, role, created_at) VALUES (?, ?, ?)')
      .run(name, role, FIXED_TIME.toISOString()).lastInsertRowid,
  );
  return { id, name, role };
}

/** Supertest calls made as `user` (sends `X-User-Id`); pass null for no session. */
export function as(app, user) {
  const call = (method, url, body) => {
    let req = request(app)[method](url);
    if (user) req = req.set('X-User-Id', String(user.id));
    return body === undefined ? req : req.send(body);
  };
  return {
    get: (url) => call('get', url),
    post: (url, body) => call('post', url, body),
    put: (url, body) => call('put', url, body),
    patch: (url, body) => call('patch', url, body),
    delete: (url) => call('delete', url),
  };
}

export const VALID_INCIDENT = {
  title: 'Login failures',
  severity: 'SEV2',
  serviceIds: [1, 2],
  description: 'Users cannot log in.',
};

/** Declares an incident through the API and returns its detail. */
export async function declare(app, user, overrides = {}) {
  const res = await as(app, user).post('/api/incidents', { ...VALID_INCIDENT, ...overrides });
  if (res.status !== 201)
    throw new Error(`declare failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.incident;
}

export const timelineCount = (db, incidentId) =>
  db.prepare('SELECT COUNT(*) AS n FROM timeline_entries WHERE incident_id = ?').get(incidentId).n;
