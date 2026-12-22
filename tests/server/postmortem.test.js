import { describe, expect, it } from 'vitest';
import { as, createUser, declare, makeTestApp, seededUser, timelineCount } from './helpers.js';

const SECTIONS = {
  impact: 'Logins failed for 90 minutes',
  rootCause: 'Expired certificate',
  wentWell: 'Fast detection',
  toImprove: 'Certificate expiry alerts',
};

/** Incident declared at 10:00 and resolved at 11:30 (fake clock), with one action. */
async function resolvedIncident() {
  const ctx = makeTestApp();
  const marco = seededUser(ctx.db, 'Marco Rossi');
  const incident = await declare(ctx.app, marco, { severity: 'SEV1' });
  const url = `/api/incidents/${incident.id}`;
  const api = as(ctx.app, marco);
  await api.post(`${url}/actions`, {
    description: 'Renew cert',
    ownerId: marco.id,
    type: 'MITIGATION',
  });
  await api.post(`${url}/updates`, { text: 'internal detail', visibility: 'INTERNAL' });
  ctx.now.advance(90 * 60_000);
  await api.patch(url, { status: 'RESOLVED' });
  return { ...ctx, marco, incident, url, pmUrl: `${url}/postmortem`, api };
}

describe('POST /api/incidents/:id/postmortem', () => {
  it('REQ-F-015: create on a non-resolved incident → 409', async () => {
    const { app, db } = makeTestApp();
    const marco = seededUser(db, 'Marco Rossi');
    const incident = await declare(app, marco);

    const res = await as(app, marco).post(`/api/incidents/${incident.id}/postmortem`);

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Incident must be resolved before creating a postmortem');
  });

  it('REQ-F-015 / REQ-F-021: create on resolved incident pre-fills everything', async () => {
    const { api, pmUrl, incident, marco, db } = await resolvedIncident();
    const entriesBefore = timelineCount(db, incident.id);

    const res = await api.post(pmUrl);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      incidentId: incident.id,
      summary: { title: 'Login failures', description: 'Users cannot log in.' },
      severity: 'SEV1',
      services: [{ name: 'Auth Service' }, { name: 'Checkout API' }],
      startedAt: '2026-12-22T10:00:00.000Z',
      resolvedAt: '2026-12-22T11:30:00.000Z',
      durationMs: 5_400_000,
      sections: { impact: '', rootCause: '', wentWell: '', toImprove: '' },
      createdBy: { id: marco.id, name: 'Marco Rossi' },
      permissions: { canEdit: true },
    });
    expect(res.body.timeline.map((t) => t.kind)).toEqual([
      'declared',
      'action_added',
      'update',
      'status_changed',
    ]);
    expect(res.body.actions.map((a) => a.description)).toEqual(['Renew cert']);
    expect(timelineCount(db, incident.id)).toBe(entriesBefore);
  });

  it('REQ-NF-005: second create → 409', async () => {
    const { api, pmUrl } = await resolvedIncident();
    await api.post(pmUrl);

    const res = await api.post(pmUrl);

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Postmortem already exists');
  });

  it('REQ-F-017: Stakeholder cannot create', async () => {
    const { app, db, pmUrl } = await resolvedIncident();
    const res = await as(app, createUser(db, 'Vic', 'STAKEHOLDER')).post(pmUrl);
    expect(res.status).toBe(403);
  });

  it('detail reports hasPostmortem after create', async () => {
    const { api, pmUrl, url } = await resolvedIncident();
    await api.post(pmUrl);
    expect((await api.get(url)).body.hasPostmortem).toBe(true);
  });
});

describe('GET / PUT /api/incidents/:id/postmortem', () => {
  it('REQ-F-016: saved sections are returned by a later GET', async () => {
    const { api, pmUrl, now } = await resolvedIncident();
    await api.post(pmUrl);
    now.advance(60_000);

    const saved = await api.put(pmUrl, SECTIONS);
    expect(saved.status).toBe(200);
    expect(saved.body.updatedAt).toBe(now().toISOString());

    const fetched = await api.get(pmUrl);
    expect(fetched.body.sections).toEqual(SECTIONS);
  });

  it('REQ-F-016: sections may be saved empty', async () => {
    const { api, pmUrl } = await resolvedIncident();
    await api.post(pmUrl);
    const res = await api.put(pmUrl, { impact: '', rootCause: '', wentWell: '', toImprove: '' });
    expect(res.status).toBe(200);
  });

  it.each([
    [{ ...SECTIONS, impact: 5 }, 'impact'],
    [{ ...SECTIONS, rootCause: 'x'.repeat(10_001) }, 'rootCause'],
    [{ impact: 'a', rootCause: 'b', wentWell: 'c' }, 'toImprove'],
  ])('invalid section → 400', async (body, field) => {
    const { api, pmUrl } = await resolvedIncident();
    await api.post(pmUrl);
    const res = await api.put(pmUrl, body);
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toEqual(expect.any(String));
  });

  it('REQ-F-016 / REQ-F-017: Stakeholder can GET but PUT → 403', async () => {
    const { app, db, api, pmUrl } = await resolvedIncident();
    await api.post(pmUrl);
    const vic = as(app, createUser(db, 'Vic', 'STAKEHOLDER'));

    const read = await vic.get(pmUrl);
    expect(read.status).toBe(200);
    expect(read.body.permissions).toEqual({ canEdit: false });
    expect((await vic.put(pmUrl, SECTIONS)).status).toBe(403);
  });

  it('GET / PUT when none exists → 404', async () => {
    const { api, pmUrl } = await resolvedIncident();
    expect((await api.get(pmUrl)).status).toBe(404);
    expect((await api.put(pmUrl, SECTIONS)).status).toBe(404);
  });

  it('reopened incident: postmortem still loads with resolvedAt null and duration null', async () => {
    const { api, pmUrl, url } = await resolvedIncident();
    await api.post(pmUrl);
    await api.patch(url, { status: 'MONITORING' });

    const res = await api.get(pmUrl);

    expect(res.status).toBe(200);
    expect(res.body.resolvedAt).toBeNull();
    expect(res.body.durationMs).toBeNull();
  });
});
