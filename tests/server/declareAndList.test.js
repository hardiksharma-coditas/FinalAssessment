import { describe, expect, it } from 'vitest';
import { as, createUser, declare, makeTestApp, seededUser, VALID_INCIDENT } from './helpers.js';

const incidentCount = (db) => db.prepare('SELECT COUNT(*) AS n FROM incidents').get().n;

describe('POST /api/incidents', () => {
  it('REQ-F-004: creates an INVESTIGATING incident, links services, declarer is responder, one declared entry', async () => {
    const { app, db, now } = makeTestApp();
    const marco = seededUser(db, 'Marco Rossi');

    const res = await as(app, marco).post('/api/incidents', {
      ...VALID_INCIDENT,
      title: '  Login failures  ',
      serviceIds: [1, 2, 2],
    });

    expect(res.status).toBe(201);
    const incident = res.body.incident;
    expect(incident).toMatchObject({
      title: 'Login failures',
      severity: 'SEV2',
      status: 'INVESTIGATING',
      ic: null,
      declaredBy: { id: marco.id, name: 'Marco Rossi' },
      declaredAt: now().toISOString(),
      resolvedAt: null,
      timeToResolveMs: null,
      hasPostmortem: false,
      permissions: { canEdit: true, canPostUpdate: true, canJoin: false },
    });
    expect(incident.services.map((s) => s.name)).toEqual(['Auth Service', 'Checkout API']);
    expect(incident.responders).toEqual([{ id: marco.id, name: 'Marco Rossi', role: 'RESPONDER' }]);
    expect(incident.timeline).toEqual([
      {
        id: expect.any(Number),
        kind: 'declared',
        actor: { id: marco.id, name: 'Marco Rossi' },
        message: 'Marco Rossi declared SEV2 incident: Login failures',
        visibility: null,
        createdAt: now().toISOString(),
      },
    ]);
  });

  it.each([
    ['empty title', { title: '  ' }, 'title'],
    ['title over 200 chars', { title: 'x'.repeat(201) }, 'title'],
    ['bad severity', { severity: 'SEV9' }, 'severity'],
    ['no services', { serviceIds: [] }, 'serviceIds'],
    ['services not an array', { serviceIds: 'all' }, 'serviceIds'],
    ['unknown service', { serviceIds: [999] }, 'serviceIds'],
    ['empty description', { description: '' }, 'description'],
    ['description over 5000 chars', { description: 'x'.repeat(5001) }, 'description'],
  ])('REQ-F-004: %s → 400 with field error, nothing created', async (_label, override, field) => {
    const { app, db } = makeTestApp();
    const before = incidentCount(db);

    const res = await as(app, seededUser(db, 'Marco Rossi')).post('/api/incidents', {
      ...VALID_INCIDENT,
      ...override,
    });

    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toEqual(expect.any(String));
    expect(incidentCount(db)).toBe(before);
  });

  it('REQ-F-004: no services → "Select at least one service"', async () => {
    const { app, db } = makeTestApp();
    const res = await as(app, seededUser(db, 'Marco Rossi')).post('/api/incidents', {
      ...VALID_INCIDENT,
      serviceIds: [],
    });
    expect(res.body.fields.serviceIds).toBe('Select at least one service');
  });

  it('REQ-F-017: Stakeholder cannot declare (403)', async () => {
    const { app, db } = makeTestApp();
    const viewer = createUser(db, 'Vic', 'STAKEHOLDER');

    const res = await as(app, viewer).post('/api/incidents', VALID_INCIDENT);

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Stakeholders have read-only access');
  });

  it('REQ-NF-005: no session → 401', async () => {
    const { app } = makeTestApp();
    const res = await as(app, null).post('/api/incidents', VALID_INCIDENT);
    expect(res.status).toBe(401);
  });
});

describe('GET /api/incidents', () => {
  it('REQ-F-005: lists active incidents before resolved ones, newest first, with all fields', async () => {
    const { app, db, now } = makeTestApp();
    const marco = seededUser(db, 'Marco Rossi');
    now.advance(60_000);
    const newest = await declare(app, marco, { title: 'Newest' });

    const res = await as(app, marco).get('/api/incidents');

    expect(res.status).toBe(200);
    expect(res.body.map((i) => i.title)).toEqual([
      'Newest',
      'Checkout errors spiking',
      'Search latency degraded',
    ]);
    expect(res.body[0]).toEqual({
      id: newest.id,
      title: 'Newest',
      severity: 'SEV2',
      status: 'INVESTIGATING',
      services: [
        { id: 2, name: 'Auth Service' },
        { id: 1, name: 'Checkout API' },
      ],
      ic: null,
      declaredAt: now().toISOString(),
      resolvedAt: null,
      timeToResolveMs: null,
    });
    expect(res.body[1].ic).toEqual({ id: expect.any(Number), name: 'Priya Shah' });
  });

  it('REQ-F-021: resolved incident has timeToResolveMs (10:00 → 11:30 = 5,400,000)', async () => {
    const { app, db, now } = makeTestApp();
    const marco = seededUser(db, 'Marco Rossi');
    const incident = await declare(app, marco);
    now.advance(90 * 60_000);
    await as(app, marco).patch(`/api/incidents/${incident.id}`, { status: 'RESOLVED' });

    const res = await as(app, marco).get('/api/incidents');

    expect(res.body.find((i) => i.id === incident.id).timeToResolveMs).toBe(5_400_000);
  });

  it('REQ-F-020: filters by status and severity', async () => {
    const { app, db } = makeTestApp();
    const marco = seededUser(db, 'Marco Rossi');
    const sev1 = await declare(app, marco, { severity: 'SEV1', title: 'Big one' });
    await declare(app, marco, { severity: 'SEV4', title: 'Small one' });

    const res = await as(app, marco).get('/api/incidents?status=INVESTIGATING&severity=SEV1');

    expect(res.body.map((i) => i.id)).toEqual([sev1.id]);
  });

  it('REQ-F-020: empty filter values mean "all"', async () => {
    const { app, db } = makeTestApp();
    const res = await as(app, seededUser(db, 'Marco Rossi')).get(
      '/api/incidents?status=&severity=',
    );
    expect(res.body).toHaveLength(2);
  });

  it('REQ-F-020: invalid filter → 400', async () => {
    const { app, db } = makeTestApp();
    const res = await as(app, seededUser(db, 'Marco Rossi')).get('/api/incidents?status=OPEN');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid filter');
  });

  it('REQ-F-005: Stakeholder can view the list', async () => {
    const { app, db } = makeTestApp();
    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER')).get('/api/incidents');
    expect(res.status).toBe(200);
  });
});
