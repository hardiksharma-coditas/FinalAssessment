import { describe, expect, it } from 'vitest';
import { as, createUser, declare, makeTestApp, seededUser, timelineCount } from './helpers.js';

const lastEntry = (incident) => incident.timeline[incident.timeline.length - 1];

/** Seeded app with a fresh incident declared by Marco (so Marco is an editor). */
async function setup() {
  const ctx = makeTestApp();
  const marco = seededUser(ctx.db, 'Marco Rossi');
  const incident = await declare(ctx.app, marco, { severity: 'SEV3' });
  return { ...ctx, marco, incident, url: `/api/incidents/${incident.id}`, api: as(ctx.app, marco) };
}

describe('GET /api/incidents/:id', () => {
  it('REQ-F-009: returns full detail with chronological timeline', async () => {
    const { app, db } = makeTestApp();

    const res = await as(app, seededUser(db, 'Priya Shah')).get('/api/incidents/1');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: 1,
      title: 'Checkout errors spiking',
      ic: { name: 'Priya Shah' },
      responders: [{ name: 'Marco Rossi', role: 'RESPONDER' }],
      permissions: { canEdit: true, canPostUpdate: true, canJoin: true },
    });
    const times = res.body.timeline.map((t) => t.createdAt);
    expect(times).toEqual([...times].sort());
    expect(res.body.actions).toHaveLength(1);
  });

  it.each([['999'], ['abc']])('unknown id %s → 404', async (id) => {
    const { app, db } = makeTestApp();
    const res = await as(app, seededUser(db, 'Priya Shah')).get(`/api/incidents/${id}`);
    expect(res.status).toBe(404);
  });

  it('REQ-F-017: Stakeholder sees detail with every permission false', async () => {
    const { app, db } = makeTestApp();
    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER')).get('/api/incidents/1');
    expect(res.body.permissions).toEqual({ canEdit: false, canPostUpdate: false, canJoin: false });
  });
});

describe('PATCH /api/incidents/:id', () => {
  it('REQ-F-006: Investigating → Identified updates status and adds exactly one entry', async () => {
    const { api, url, db, incident, marco, now } = await setup();
    now.advance(5 * 60_000);

    const res = await api.patch(url, { status: 'IDENTIFIED' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('IDENTIFIED');
    expect(timelineCount(db, incident.id)).toBe(2);
    expect(lastEntry(res.body)).toMatchObject({
      kind: 'status_changed',
      actor: { id: marco.id, name: 'Marco Rossi' },
      message: 'Marco Rossi changed status Investigating → Identified',
      createdAt: now().toISOString(),
    });
  });

  it('REQ-F-006: → Resolved sets resolvedAt; reopening clears it', async () => {
    const { api, url, now } = await setup();
    now.advance(90 * 60_000);

    const resolved = await api.patch(url, { status: 'RESOLVED' });
    expect(resolved.body.resolvedAt).toBe(now().toISOString());
    expect(resolved.body.timeToResolveMs).toBe(5_400_000);

    const reopened = await api.patch(url, { status: 'MONITORING' });
    expect(reopened.body.resolvedAt).toBeNull();
    expect(reopened.body.timeToResolveMs).toBeNull();
  });

  it('REQ-F-007: SEV3 → SEV1 updates severity and adds an entry', async () => {
    const { api, url } = await setup();

    const res = await api.patch(url, { severity: 'SEV1' });

    expect(res.body.severity).toBe('SEV1');
    expect(lastEntry(res.body)).toMatchObject({
      kind: 'severity_changed',
      message: 'Marco Rossi changed severity SEV3 → SEV1',
    });
  });

  it('REQ-F-009: both fields → two entries, status first', async () => {
    const { api, url } = await setup();

    const res = await api.patch(url, { status: 'IDENTIFIED', severity: 'SEV1' });

    expect(res.body.timeline.map((t) => t.kind)).toEqual([
      'declared',
      'status_changed',
      'severity_changed',
    ]);
  });

  it('REQ-F-009: same-value change adds no entry', async () => {
    const { api, url, db, incident } = await setup();

    const res = await api.patch(url, { status: 'INVESTIGATING', severity: 'SEV3' });

    expect(res.status).toBe(200);
    expect(timelineCount(db, incident.id)).toBe(1);
  });

  it.each([
    [{ status: 'DONE' }, 'status'],
    [{ severity: 'SEV0' }, 'severity'],
  ])('REQ-F-006: invalid value %o → 400 field error', async (body, field) => {
    const { api, url } = await setup();
    const res = await api.patch(url, body);
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toEqual(expect.any(String));
  });

  it('PATCH with neither field → 400 "Nothing to change"', async () => {
    const { api, url } = await setup();
    const res = await api.patch(url, {});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Nothing to change');
  });

  it('REQ-F-018: unassigned responder gets 403', async () => {
    const { app, db, url } = await setup();
    const res = await as(app, seededUser(db, 'Lena Kim')).patch(url, { status: 'IDENTIFIED' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Join the incident as a responder to make changes');
  });
});

describe('people: IC, responders, join', () => {
  it('REQ-F-008: assigning, changing and clearing the IC each add one entry', async () => {
    const { api, url, db } = await setup();
    const priya = seededUser(db, 'Priya Shah');
    const lena = seededUser(db, 'Lena Kim');

    const assigned = await api.put(`${url}/ic`, { userId: priya.id });
    expect(assigned.body.ic).toEqual({ id: priya.id, name: 'Priya Shah' });
    expect(lastEntry(assigned.body).message).toBe(
      'Marco Rossi assigned Priya Shah as incident commander',
    );

    const changed = await api.put(`${url}/ic`, { userId: lena.id });
    expect(lastEntry(changed.body).message).toBe(
      'Marco Rossi assigned Lena Kim as incident commander',
    );

    const cleared = await api.put(`${url}/ic`, { userId: null });
    expect(cleared.body.ic).toBeNull();
    expect(lastEntry(cleared.body)).toMatchObject({
      kind: 'ic_changed',
      message: 'Marco Rossi removed Lena Kim as incident commander',
    });
    expect(cleared.body.timeline).toHaveLength(4);
  });

  it('REQ-F-009: assigning the same IC again adds no entry', async () => {
    const { api, url, db, incident } = await setup();
    const priya = seededUser(db, 'Priya Shah');
    await api.put(`${url}/ic`, { userId: priya.id });

    await api.put(`${url}/ic`, { userId: priya.id });

    expect(timelineCount(db, incident.id)).toBe(2);
  });

  it.each([
    ['unknown user', () => 999, 'Unknown user'],
    ['missing user', () => undefined, 'Unknown user'],
  ])('REQ-F-008: IC %s → 400', async (_label, userId, message) => {
    const { api, url } = await setup();
    const res = await api.put(`${url}/ic`, { userId: userId() });
    expect(res.status).toBe(400);
    expect(res.body.fields.userId).toBe(message);
  });

  it('REQ-F-008: Stakeholder cannot be assigned as IC or responder', async () => {
    const { api, url, db } = await setup();
    const vic = createUser(db, 'Vic', 'STAKEHOLDER');

    const ic = await api.put(`${url}/ic`, { userId: vic.id });
    const responder = await api.post(`${url}/responders`, { userId: vic.id });

    for (const res of [ic, responder]) {
      expect(res.status).toBe(400);
      expect(res.body.fields.userId).toBe('Stakeholders cannot be assigned');
    }
  });

  it('REQ-F-008: add and remove a responder, one entry each', async () => {
    const { api, url, db } = await setup();
    const lena = seededUser(db, 'Lena Kim');

    const added = await api.post(`${url}/responders`, { userId: lena.id });
    expect(added.status).toBe(200);
    expect(added.body.responders.map((r) => r.name)).toEqual(['Lena Kim', 'Marco Rossi']);
    expect(lastEntry(added.body)).toMatchObject({
      kind: 'responder_added',
      message: 'Marco Rossi added Lena Kim as responder',
    });

    const again = await api.post(`${url}/responders`, { userId: lena.id });
    expect(again.body.timeline).toHaveLength(2);

    const removed = await api.delete(`${url}/responders/${lena.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.responders.map((r) => r.name)).toEqual(['Marco Rossi']);
    expect(lastEntry(removed.body)).toMatchObject({
      kind: 'responder_removed',
      message: 'Marco Rossi removed Lena Kim as responder',
    });
  });

  it('removing a user who is not a responder → 404', async () => {
    const { api, url, db } = await setup();
    const res = await api.delete(`${url}/responders/${seededUser(db, 'Lena Kim').id}`);
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Not a responder');
  });

  it('an editor who removes themselves loses edit rights and can join again', async () => {
    const { api, url, marco } = await setup();
    const res = await api.delete(`${url}/responders/${marco.id}`);
    expect(res.body.permissions).toEqual({ canEdit: false, canPostUpdate: false, canJoin: true });
  });

  it('REQ-F-018: unassigned responder: 403 on PATCH, join → entry, then PATCH allowed', async () => {
    const { app, db, url } = await setup();
    const lena = as(app, seededUser(db, 'Lena Kim'));

    const before = await lena.get(url);
    expect(before.body.permissions).toEqual({
      canEdit: false,
      canPostUpdate: false,
      canJoin: true,
    });
    expect((await lena.patch(url, { status: 'IDENTIFIED' })).status).toBe(403);

    const joined = await lena.post(`${url}/join`);
    expect(joined.status).toBe(200);
    expect(lastEntry(joined.body)).toMatchObject({
      kind: 'responder_added',
      message: 'Lena Kim joined as responder',
    });
    expect(joined.body.permissions.canEdit).toBe(true);

    expect((await lena.patch(url, { status: 'IDENTIFIED' })).status).toBe(200);
  });

  it('joining when already a responder is a no-op', async () => {
    const { api, url, db, incident } = await setup();
    const res = await api.post(`${url}/join`);
    expect(res.status).toBe(200);
    expect(timelineCount(db, incident.id)).toBe(1);
  });

  it('REQ-F-017: Stakeholder cannot join', async () => {
    const { app, db, url } = await setup();
    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER')).post(`${url}/join`);
    expect(res.status).toBe(403);
  });
});

describe('POST /api/incidents/:id/notes', () => {
  it('REQ-F-010: adds a note with author and time', async () => {
    const { api, url, marco, now } = await setup();

    const res = await api.post(`${url}/notes`, { text: '  Restarted pod  ' });

    expect(res.status).toBe(201);
    expect(lastEntry(res.body)).toMatchObject({
      kind: 'note',
      actor: { id: marco.id, name: 'Marco Rossi' },
      message: 'Restarted pod',
      createdAt: now().toISOString(),
    });
  });

  it.each([[''], ['   '], ['x'.repeat(2001)]])('REQ-F-010: invalid note → 400', async (text) => {
    const { api, url } = await setup();
    const res = await api.post(`${url}/notes`, { text });
    expect(res.status).toBe(400);
    expect(res.body.fields.text).toEqual(expect.any(String));
  });

  it('REQ-F-018: unassigned user cannot add a note', async () => {
    const { app, db, url } = await setup();
    const res = await as(app, seededUser(db, 'Lena Kim')).post(`${url}/notes`, { text: 'hi' });
    expect(res.status).toBe(403);
  });
});
