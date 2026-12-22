import { describe, expect, it } from 'vitest';
import { as, createUser, declare, makeTestApp, seededUser, timelineCount } from './helpers.js';

async function setup() {
  const ctx = makeTestApp();
  const marco = seededUser(ctx.db, 'Marco Rossi');
  const lena = seededUser(ctx.db, 'Lena Kim');
  const incident = await declare(ctx.app, marco);
  const url = `/api/incidents/${incident.id}`;
  const api = as(ctx.app, marco);
  const addAction = (body = {}) =>
    api.post(`${url}/actions`, {
      description: 'Roll back release',
      ownerId: lena.id,
      type: 'MITIGATION',
      ...body,
    });
  return { ...ctx, marco, lena, incident, url, api, addAction };
}

describe('POST /api/incidents/:id/actions', () => {
  it('REQ-F-014: adds an OPEN action and one action_added entry', async () => {
    const { addAction, lena, now } = await setup();

    const res = await addAction();

    expect(res.status).toBe(201);
    expect(res.body.actions).toEqual([
      {
        id: expect.any(Number),
        description: 'Roll back release',
        owner: { id: lena.id, name: 'Lena Kim' },
        type: 'MITIGATION',
        status: 'OPEN',
        createdAt: now().toISOString(),
      },
    ]);
    expect(res.body.timeline.at(-1)).toMatchObject({
      kind: 'action_added',
      message: 'Marco Rossi added mitigation action for Lena Kim: Roll back release',
    });
  });

  it.each([
    [{ description: '  ' }, 'description'],
    [{ description: 'x'.repeat(501) }, 'description'],
    [{ type: 'OTHER' }, 'type'],
    [{ ownerId: 999 }, 'ownerId'],
  ])('REQ-F-014: invalid action %o → 400', async (override, field) => {
    const { addAction } = await setup();
    const res = await addAction(override);
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toEqual(expect.any(String));
  });

  it('REQ-F-014: Stakeholder cannot own an action', async () => {
    const { addAction, db } = await setup();
    const res = await addAction({ ownerId: createUser(db, 'Vic', 'STAKEHOLDER').id });
    expect(res.status).toBe(400);
    expect(res.body.fields.ownerId).toBe('Stakeholders cannot be assigned');
  });

  it('REQ-F-017: Stakeholder cannot add an action', async () => {
    const { app, db, url, lena } = await setup();
    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER')).post(`${url}/actions`, {
      description: 'x',
      ownerId: lena.id,
      type: 'MITIGATION',
    });
    expect(res.status).toBe(403);
  });

  it('actions can be added after the incident is resolved', async () => {
    const { api, url, addAction } = await setup();
    await api.patch(url, { status: 'RESOLVED' });
    expect((await addAction({ type: 'FOLLOW_UP' })).status).toBe(201);
  });
});

describe('PATCH /api/incidents/:id/actions/:actionId', () => {
  it('REQ-F-014: mark done → DONE + one action_done entry; same status → no entry; reopen', async () => {
    const { api, url, addAction, db, incident } = await setup();
    const actionId = (await addAction()).body.actions[0].id;

    const done = await api.patch(`${url}/actions/${actionId}`, { status: 'DONE' });
    expect(done.status).toBe(200);
    expect(done.body.actions[0].status).toBe('DONE');
    expect(done.body.timeline.at(-1)).toMatchObject({
      kind: 'action_done',
      message: 'Marco Rossi marked action done: Roll back release',
    });
    const count = timelineCount(db, incident.id);

    await api.patch(`${url}/actions/${actionId}`, { status: 'DONE' });
    expect(timelineCount(db, incident.id)).toBe(count);

    const reopened = await api.patch(`${url}/actions/${actionId}`, { status: 'OPEN' });
    expect(reopened.body.timeline.at(-1)).toMatchObject({
      kind: 'action_reopened',
      message: 'Marco Rossi reopened action: Roll back release',
    });
  });

  it('lists open actions first', async () => {
    const { api, url, addAction } = await setup();
    const first = (await addAction({ description: 'First' })).body.actions[0].id;
    await addAction({ description: 'Second' });

    const res = await api.patch(`${url}/actions/${first}`, { status: 'DONE' });

    expect(res.body.actions.map((a) => a.description)).toEqual(['Second', 'First']);
  });

  it('invalid status → 400', async () => {
    const { api, url, addAction } = await setup();
    const actionId = (await addAction()).body.actions[0].id;
    const res = await api.patch(`${url}/actions/${actionId}`, { status: 'CLOSED' });
    expect(res.status).toBe(400);
    expect(res.body.fields.status).toEqual(expect.any(String));
  });

  it('REQ-NF-005: action id from another incident → 404', async () => {
    const { api, url } = await setup();
    // Action 1 belongs to seeded incident 1.
    const res = await api.patch(`${url}/actions/1`, { status: 'DONE' });
    expect(res.status).toBe(404);
  });

  it('REQ-F-018: unassigned user cannot toggle an action', async () => {
    const { app, url, addAction, lena } = await setup();
    const actionId = (await addAction()).body.actions[0].id;
    const res = await as(app, lena).patch(`${url}/actions/${actionId}`, { status: 'DONE' });
    expect(res.status).toBe(403);
  });
});
