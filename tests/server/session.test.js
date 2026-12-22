import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, makeTestApp } from './helpers.js';

const login = (app, body) => request(app).post('/api/session').send(body);

describe('POST /api/session', () => {
  it('REQ-F-001: creates a guest user from name + role and returns 201', async () => {
    const { app, db } = makeTestApp();

    const res = await login(app, { name: '  Alice  ', role: 'RESPONDER' });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: expect.any(Number), name: 'Alice', role: 'RESPONDER' });
    const stored = db.prepare('SELECT name, role FROM users WHERE id = ?').get(res.body.user.id);
    expect(stored).toEqual({ name: 'Alice', role: 'RESPONDER' });
  });

  it('REQ-F-001: same name (case-insensitive, trimmed) and role reuses the user with 200', async () => {
    const { app } = makeTestApp();
    const first = await login(app, { name: 'Alice', role: 'IC' });

    const second = await login(app, { name: ' alice ', role: 'IC' });

    expect(second.status).toBe(200);
    expect(second.body.user.id).toBe(first.body.user.id);
  });

  it('A-008: same name with a different role is a separate user', async () => {
    const { app } = makeTestApp();
    const asIc = await login(app, { name: 'Alice', role: 'IC' });

    const asStakeholder = await login(app, { name: 'Alice', role: 'STAKEHOLDER' });

    expect(asStakeholder.status).toBe(201);
    expect(asStakeholder.body.user.id).not.toBe(asIc.body.user.id);
  });

  it('logging in as a seeded team member returns that member', async () => {
    const { app } = makeTestApp();

    const res = await login(app, { name: 'Priya Shah', role: 'IC' });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Priya Shah');
  });

  it.each([
    ['empty name', { name: '', role: 'IC' }, { name: 'Name is required' }],
    ['whitespace name', { name: '   ', role: 'IC' }, { name: 'Name is required' }],
    ['missing name', { role: 'IC' }, { name: 'Name is required' }],
    ['non-string name', { name: 42, role: 'IC' }, { name: 'Name is required' }],
    [
      'name over 50 chars',
      { name: 'x'.repeat(51), role: 'IC' },
      { name: 'Name must be 50 characters or fewer' },
    ],
    ['unknown role', { name: 'Alice', role: 'ADMIN' }, { role: 'Choose a role' }],
    ['missing everything', {}, { name: 'Name is required', role: 'Choose a role' }],
  ])('REQ-F-001: %s → 400 with field errors', async (_label, body, fields) => {
    const { app, db } = makeTestApp();
    const usersBefore = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;

    const res = await login(app, body);

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual(fields);
    expect(db.prepare('SELECT COUNT(*) AS n FROM users').get().n).toBe(usersBefore);
  });

  it('accepts a name of exactly 50 characters', async () => {
    const { app } = makeTestApp();

    const res = await login(app, { name: 'x'.repeat(50), role: 'IC' });

    expect(res.status).toBe(201);
  });

  it('request with no body → 400 field errors, not 500', async () => {
    const { app } = makeTestApp();

    const res = await request(app).post('/api/session');

    expect(res.status).toBe(400);
    expect(res.body.fields).toHaveProperty('name');
  });
});

describe('session middleware', () => {
  it('REQ-F-001: GET /api/me returns the user for a valid X-User-Id', async () => {
    const { app, db } = makeTestApp();
    const user = createUser(db, 'Gina', 'STAKEHOLDER');

    const res = await request(app).get('/api/me').set('X-User-Id', String(user.id));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user });
  });

  it.each([
    ['no header', undefined],
    ['unknown id (e.g. DB was reset)', '9999'],
    ['non-numeric id', 'abc'],
    ['zero', '0'],
    ['id with junk', '1; DROP TABLE users'],
  ])('REQ-NF-005: %s → 401 Please log in', async (_label, header) => {
    const { app } = makeTestApp();
    const req = request(app).get('/api/me');
    if (header !== undefined) req.set('X-User-Id', header);

    const res = await req;

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Please log in' });
  });

  it.each(['/api/services', '/api/users'])('REQ-NF-005: %s requires a session', async (path) => {
    const { app } = makeTestApp();

    const res = await request(app).get(path);

    expect(res.status).toBe(401);
  });

  it('unknown routes still 404 without a session', async () => {
    const { app } = makeTestApp();

    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
  });
});

describe('GET /api/users', () => {
  it('A-007: lists every known user (team + guests) sorted by name', async () => {
    const { app, db } = makeTestApp();
    const guest = createUser(db, 'Aaron Guest', 'RESPONDER');

    const res = await request(app).get('/api/users').set('X-User-Id', String(guest.id));

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body[0]).toEqual(guest);
    expect(res.body.map((u) => u.name)).toEqual([
      'Aaron Guest',
      'Lena Kim',
      'Marco Rossi',
      'Priya Shah',
      'Sam Patel',
    ]);
  });
});
