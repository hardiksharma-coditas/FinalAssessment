import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';
import { FIXED_TIME, makeTestApp } from './helpers.js';

const count = (db, table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;

describe('seed data', () => {
  it('REQ-F-003: a fresh DB has at least 5 services and GET /api/services returns them sorted', async () => {
    const { app, db } = makeTestApp();

    const res = await request(app).get('/api/services').set('X-User-Id', '1');

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(5);
    expect(res.body.length).toBe(count(db, 'services'));
    expect(res.body[0]).toEqual({ id: expect.any(Number), name: 'Auth Service', team: 'Identity' });
    const names = res.body.map((s) => s.name);
    expect(names).toEqual([...names].sort());
  });

  it('seeds 4 team members and 2 demo incidents (one active SEV2, one resolved SEV3)', () => {
    const { db } = makeTestApp();

    expect(count(db, 'users')).toBe(4);
    const incidents = db
      .prepare(
        'SELECT title, severity, status, declared_at, resolved_at FROM incidents ORDER BY id',
      )
      .all();
    expect(incidents).toHaveLength(2);
    expect(incidents[0]).toMatchObject({
      title: 'Checkout errors spiking',
      severity: 'SEV2',
      resolved_at: null,
    });
    expect(incidents[0].status).not.toBe('RESOLVED');
    expect(incidents[1]).toMatchObject({
      title: 'Search latency degraded',
      severity: 'SEV3',
      status: 'RESOLVED',
    });
    // Declared 2 h before seed time, resolved 30 min later.
    expect(new Date(incidents[1].declared_at).getTime()).toBe(FIXED_TIME.getTime() - 120 * 60000);
    expect(new Date(incidents[1].resolved_at).getTime()).toBe(FIXED_TIME.getTime() - 90 * 60000);
  });

  it('gives the active demo incident an IC, a responder, a stakeholder update and an open mitigation', () => {
    const { db } = makeTestApp();
    const incident = db
      .prepare(`SELECT id, ic_user_id FROM incidents WHERE title = 'Checkout errors spiking'`)
      .get();

    expect(incident.ic_user_id).not.toBeNull();
    const responders = db
      .prepare('SELECT COUNT(*) AS n FROM incident_responders WHERE incident_id = ?')
      .get(incident.id).n;
    expect(responders).toBeGreaterThanOrEqual(1);
    const stakeholderUpdates = db
      .prepare(
        `SELECT COUNT(*) AS n FROM timeline_entries
         WHERE incident_id = ? AND kind = 'update' AND visibility = 'STAKEHOLDER'`,
      )
      .get(incident.id).n;
    expect(stakeholderUpdates).toBe(1);
    const action = db
      .prepare('SELECT type, status FROM action_items WHERE incident_id = ?')
      .get(incident.id);
    expect(action).toEqual({ type: 'MITIGATION', status: 'OPEN' });
  });
});

describe('persistence', () => {
  let dir;

  afterEach(() => {
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it('REQ-NF-002: data survives closing and reopening the DB file, and the seed is not duplicated', () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'incidents-'));
    const file = path.join(dir, 'nested', 'incidents.db');

    const first = openDb(file);
    first
      .prepare('INSERT INTO users (name, role, created_at) VALUES (?, ?, ?)')
      .run('Guest Gina', 'STAKEHOLDER', new Date().toISOString());
    const servicesBefore = count(first, 'services');
    first.close();

    const second = openDb(file);
    const guest = second.prepare(`SELECT role FROM users WHERE name = 'Guest Gina'`).get();
    expect(guest).toEqual({ role: 'STAKEHOLDER' });
    expect(count(second, 'services')).toBe(servicesBefore);
    expect(count(second, 'users')).toBe(5);
    expect(count(second, 'incidents')).toBe(2);
    second.close();
  });
});

describe('error handling', () => {
  it('REQ-NF-005: unknown /api route returns 404 JSON', async () => {
    const { app } = makeTestApp();

    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  it('REQ-NF-005: malformed JSON body returns 400 JSON', async () => {
    const { app } = makeTestApp();

    const res = await request(app)
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid JSON body' });
  });

  it('REQ-NF-005: unhandled exceptions return 500 without a stack trace', async () => {
    const db = openDb(':memory:');
    const app = createApp({ db });
    db.close(); // every query now throws
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app).get('/api/services').set('X-User-Id', '1');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
