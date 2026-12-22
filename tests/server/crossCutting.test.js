import { describe, expect, it } from 'vitest';
import { as, createUser, declare, makeTestApp, seededUser, VALID_INCIDENT } from './helpers.js';

/**
 * Every write route with a valid body, so the only reason to refuse is the caller's role.
 * Built per test from a resolved incident (with an action and a postmortem) owned by Marco.
 */
async function writeRoutes() {
  const ctx = makeTestApp();
  const marco = seededUser(ctx.db, 'Marco Rossi');
  const lena = seededUser(ctx.db, 'Lena Kim');
  const priya = seededUser(ctx.db, 'Priya Shah');
  const incident = await declare(ctx.app, marco);
  const url = `/api/incidents/${incident.id}`;
  const api = as(ctx.app, marco);
  const action = await api.post(`${url}/actions`, {
    description: 'Fix',
    ownerId: marco.id,
    type: 'MITIGATION',
  });
  const actionId = action.body.actions[0].id;
  // A second resolved incident without a postmortem, for the create route.
  const other = await declare(ctx.app, marco, { title: 'Other' });
  await as(ctx.app, marco).patch(`/api/incidents/${other.id}`, { status: 'RESOLVED' });
  await api.patch(url, { status: 'RESOLVED' });
  await api.post(`${url}/postmortem`);

  const sections = { impact: 'a', rootCause: 'b', wentWell: 'c', toImprove: 'd' };
  const routes = [
    ['POST /incidents', 'post', '/api/incidents', VALID_INCIDENT],
    ['PATCH /incidents/:id', 'patch', url, { severity: 'SEV1' }],
    ['PUT /incidents/:id/ic', 'put', `${url}/ic`, { userId: priya.id }],
    ['POST /incidents/:id/responders', 'post', `${url}/responders`, { userId: lena.id }],
    ['DELETE /incidents/:id/responders/:userId', 'delete', `${url}/responders/${marco.id}`],
    ['POST /incidents/:id/join', 'post', `${url}/join`],
    ['POST /incidents/:id/notes', 'post', `${url}/notes`, { text: 'n' }],
    [
      'POST /incidents/:id/updates',
      'post',
      `${url}/updates`,
      { text: 'u', visibility: 'INTERNAL' },
    ],
    [
      'POST /incidents/:id/actions',
      'post',
      `${url}/actions`,
      { description: 'd', ownerId: marco.id, type: 'FOLLOW_UP' },
    ],
    [
      'PATCH /incidents/:id/actions/:actionId',
      'patch',
      `${url}/actions/${actionId}`,
      { status: 'DONE' },
    ],
    ['POST /incidents/:id/postmortem', 'post', `/api/incidents/${other.id}/postmortem`],
    ['PUT /incidents/:id/postmortem', 'put', `${url}/postmortem`, sections],
  ];
  return { ...ctx, routes };
}

const ROUTE_NAMES = [
  'POST /incidents',
  'PATCH /incidents/:id',
  'PUT /incidents/:id/ic',
  'POST /incidents/:id/responders',
  'DELETE /incidents/:id/responders/:userId',
  'POST /incidents/:id/join',
  'POST /incidents/:id/notes',
  'POST /incidents/:id/updates',
  'POST /incidents/:id/actions',
  'PATCH /incidents/:id/actions/:actionId',
  'POST /incidents/:id/postmortem',
  'PUT /incidents/:id/postmortem',
];

// Routes any non-stakeholder may call, so an unassigned user is not refused.
const OPEN_TO_ANY_NON_STAKEHOLDER = new Set(['POST /incidents', 'POST /incidents/:id/join']);

describe('REQ-F-017 / REQ-NF-005: Stakeholder is read-only on every write route', () => {
  it.each(ROUTE_NAMES)('%s → 403', async (name) => {
    const { app, db, routes } = await writeRoutes();
    const [, method, url, body] = routes.find(([n]) => n === name);

    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER'))[method](url, body);

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Stakeholders have read-only access');
  });

  it('the table covers every write route', async () => {
    const { routes } = await writeRoutes();
    expect(routes.map(([n]) => n)).toEqual(ROUTE_NAMES);
  });
});

describe('REQ-F-018: unassigned non-stakeholder is refused on editor routes', () => {
  it.each(ROUTE_NAMES.filter((n) => !OPEN_TO_ANY_NON_STAKEHOLDER.has(n)))(
    '%s → 403',
    async (name) => {
      const { app, routes } = await writeRoutes();
      const [, method, url, body] = routes.find(([n]) => n === name);
      // Lena is a seeded responder but not assigned to these incidents.
      const res = await as(app, seededUser(app.locals.db, 'Lena Kim'))[method](url, body);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Join the incident as a responder to make changes');
    },
  );
});

describe('REQ-NF-005: no session → 401 on protected routes', () => {
  it.each([
    ['get', '/api/incidents'],
    ['get', '/api/incidents/1'],
    ['get', '/api/incidents/2/postmortem'],
    ['post', '/api/incidents/1/notes'],
  ])('%s %s → 401', async (method, url) => {
    const { app } = makeTestApp();
    expect((await as(app, null)[method](url)).status).toBe(401);
  });
});

describe('REQ-NF-004: performance with 100 incidents and 1,000 timeline entries', () => {
  it('list and detail each respond in under 1 s', async () => {
    const { app, db, now } = makeTestApp();
    const marco = seededUser(db, 'Marco Rossi');
    const insertIncident = db.prepare(
      `INSERT INTO incidents (title, description, severity, status, declared_by, declared_at)
       VALUES (?, 'd', 'SEV3', 'INVESTIGATING', ?, ?)`,
    );
    const link = db.prepare(
      'INSERT INTO incident_services (incident_id, service_id) VALUES (?, 1)',
    );
    const entry = db.prepare(
      `INSERT INTO timeline_entries (incident_id, kind, actor_user_id, message, created_at)
       VALUES (?, 'note', ?, 'note', ?)`,
    );
    let busiest;
    db.transaction(() => {
      for (let i = 0; i < 100; i++) {
        const id = Number(
          insertIncident.run(`Incident ${i}`, marco.id, now().toISOString()).lastInsertRowid,
        );
        link.run(id);
        for (let j = 0; j < 10; j++) entry.run(id, marco.id, now().toISOString());
        busiest = id;
      }
    })();
    const api = as(app, marco);

    let start = performance.now();
    const list = await api.get('/api/incidents');
    const listMs = performance.now() - start;

    start = performance.now();
    const detail = await api.get(`/api/incidents/${busiest}`);
    const detailMs = performance.now() - start;

    expect(list.body.length).toBeGreaterThanOrEqual(100);
    expect(detail.body.timeline).toHaveLength(10);
    expect(listMs).toBeLessThan(1000);
    expect(detailMs).toBeLessThan(1000);
  });
});
