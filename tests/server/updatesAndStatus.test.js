import { describe, expect, it } from 'vitest';
import { as, createUser, declare, makeTestApp, seededUser } from './helpers.js';

async function setup() {
  const ctx = makeTestApp();
  const marco = seededUser(ctx.db, 'Marco Rossi');
  const incident = await declare(ctx.app, marco, { title: 'Payments down', severity: 'SEV1' });
  return { ...ctx, marco, incident, url: `/api/incidents/${incident.id}`, api: as(ctx.app, marco) };
}

describe('POST /api/incidents/:id/updates', () => {
  it('REQ-F-011: stakeholder update appears on the timeline and on the status page', async () => {
    const { api, app, url, incident, now } = await setup();

    const res = await api.post(`${url}/updates`, {
      text: 'We are looking into it',
      visibility: 'STAKEHOLDER',
    });

    expect(res.status).toBe(201);
    expect(res.body.timeline.at(-1)).toMatchObject({
      kind: 'update',
      visibility: 'STAKEHOLDER',
      message: 'We are looking into it',
    });
    const status = await as(app, null).get(`/api/status/${incident.id}`);
    expect(status.body.updates).toEqual([
      { text: 'We are looking into it', createdAt: now().toISOString() },
    ]);
  });

  it('REQ-F-012: internal update is on the timeline but not on the status page', async () => {
    const { api, app, url, incident } = await setup();

    const res = await api.post(`${url}/updates`, {
      text: 'DB primary failed',
      visibility: 'INTERNAL',
    });

    expect(res.body.timeline.at(-1)).toMatchObject({ kind: 'update', visibility: 'INTERNAL' });
    const status = await as(app, null).get(`/api/status/${incident.id}`);
    expect(status.body.updates).toEqual([]);
    expect(JSON.stringify(status.body)).not.toContain('DB primary failed');
  });

  it.each([
    [{ text: '', visibility: 'INTERNAL' }, 'text'],
    [{ text: 'x'.repeat(2001), visibility: 'INTERNAL' }, 'text'],
    [{ text: 'ok' }, 'visibility'],
    [{ text: 'ok', visibility: 'PUBLIC' }, 'visibility'],
  ])('REQ-F-011: invalid update %o → 400', async (body, field) => {
    const { api, url } = await setup();
    const res = await api.post(`${url}/updates`, body);
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toEqual(expect.any(String));
  });

  it('REQ-F-018: unassigned COMMS can post an update but gets 403 on PATCH', async () => {
    const { app, db, url } = await setup();
    const sam = as(app, seededUser(db, 'Sam Patel'));

    const detail = await sam.get(url);
    expect(detail.body.permissions).toEqual({ canEdit: false, canPostUpdate: true, canJoin: true });
    expect(
      (await sam.post(`${url}/updates`, { text: 'hi', visibility: 'STAKEHOLDER' })).status,
    ).toBe(201);
    expect((await sam.patch(url, { status: 'IDENTIFIED' })).status).toBe(403);
  });

  it('REQ-F-017: Stakeholder posting an update → 403', async () => {
    const { app, db, url } = await setup();
    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER')).post(`${url}/updates`, {
      text: 'hi',
      visibility: 'STAKEHOLDER',
    });
    expect(res.status).toBe(403);
  });

  it('REQ-F-018: unassigned responder cannot post an update', async () => {
    const { app, db, url } = await setup();
    const res = await as(app, seededUser(db, 'Lena Kim')).post(`${url}/updates`, {
      text: 'hi',
      visibility: 'INTERNAL',
    });
    expect(res.status).toBe(403);
  });
});

describe('GET /api/status/:id', () => {
  it('REQ-F-012: lists only stakeholder updates, newest first, with title/severity/status/services', async () => {
    const { api, app, url, incident, now } = await setup();
    await api.post(`${url}/updates`, { text: 'First', visibility: 'STAKEHOLDER' });
    now.advance(60_000);
    await api.post(`${url}/notes`, { text: 'secret note' });
    await api.post(`${url}/updates`, { text: 'Internal', visibility: 'INTERNAL' });
    now.advance(60_000);
    await api.post(`${url}/updates`, { text: 'Second', visibility: 'STAKEHOLDER' });

    const res = await as(app, null).get(`/api/status/${incident.id}`);

    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'declaredAt',
        'id',
        'resolvedAt',
        'services',
        'severity',
        'status',
        'title',
        'updates',
      ].sort(),
    );
    expect(res.body).toMatchObject({
      title: 'Payments down',
      severity: 'SEV1',
      status: 'INVESTIGATING',
      services: [{ name: 'Auth Service' }, { name: 'Checkout API' }],
    });
    expect(res.body.updates.map((u) => u.text)).toEqual(['Second', 'First']);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain('secret note');
    expect(raw).not.toContain('Marco');
  });

  it('unknown incident → 404', async () => {
    const { app } = makeTestApp();
    expect((await as(app, null).get('/api/status/999')).status).toBe(404);
  });

  it('a resolved incident is still viewable', async () => {
    const { app } = makeTestApp();
    const res = await as(app, null).get('/api/status/2');
    expect(res.body.status).toBe('RESOLVED');
  });
});

describe('GET /api/status', () => {
  it('REQ-F-013: returns only active incidents, SEV1 first, with latest stakeholder update or null', async () => {
    const { api, app, url } = await setup();
    await api.post(`${url}/updates`, { text: 'Old', visibility: 'STAKEHOLDER' });
    await api.post(`${url}/updates`, { text: 'Hidden', visibility: 'INTERNAL' });

    const res = await as(app, null).get('/api/status');

    expect(res.status).toBe(200);
    // Seed: active SEV2 "Checkout errors spiking" (has a stakeholder update), resolved SEV3.
    expect(res.body.map((i) => i.title)).toEqual(['Payments down', 'Checkout errors spiking']);
    expect(res.body[0]).toEqual({
      id: expect.any(Number),
      title: 'Payments down',
      severity: 'SEV1',
      status: 'INVESTIGATING',
      latestUpdate: { text: 'Old', createdAt: expect.any(String) },
    });
  });

  it('REQ-F-013: incident with no stakeholder update has latestUpdate null', async () => {
    const { app, db } = makeTestApp();
    await declare(app, seededUser(db, 'Marco Rossi'), { severity: 'SEV1' });

    const res = await as(app, null).get('/api/status');

    expect(res.body[0].latestUpdate).toBeNull();
  });
});
