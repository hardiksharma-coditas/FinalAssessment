# SPEC-001: Platform, data store & seed data

_Covers: REQ-F-003, REQ-NF-001, REQ-NF-002, REQ-NF-005 (error handling), REQ-NF-006 (test harness), REQ-NF-008 · Milestone: M1 · Status: draft_

## Purpose
Set up the runnable skeleton: one npm project with an Express API and a React/Vite client, a SQLite database that persists across restarts, automatic schema creation and seeding, shared error handling, and a test harness every other spec builds on.

## Behaviour / flows
1. `npm install` installs everything; `npm run dev` starts the API on `PORT` (default 3001) and Vite on 5173 with `/api` proxied to the API.
2. On start, `openDb(DB_PATH)` creates the `data/` folder if needed, opens the file, enables foreign keys and WAL, and runs `schema.sql` (`CREATE TABLE IF NOT EXISTS …`).
3. If the `services` table is empty, `seed(db, now)` inserts the seed data (below) in one transaction. Seeding runs only once, so data created by users survives restarts.
4. `createApp({ db, now })` returns the Express app: JSON body parser (limit 100 kb), session middleware (SPEC-002), routes, 404 handler for unknown `/api/*`, error middleware.
5. `npm test` runs all Vitest suites. Server tests use `openDb(':memory:')` + seed and a fake clock.

## Data model
Full schema (`server/schema.sql`):

| Table | Columns | Rules |
|---|---|---|
| `users` | id INTEGER PK, name TEXT, role TEXT, created_at TEXT | role ∈ `IC`, `RESPONDER`, `COMMS`, `STAKEHOLDER` |
| `services` | id INTEGER PK, name TEXT UNIQUE, team TEXT | seeded only |
| `incidents` | id INTEGER PK, title, description, severity, status, ic_user_id NULL → users, declared_by → users, declared_at, resolved_at NULL | severity ∈ `SEV1..SEV4`; status ∈ `INVESTIGATING`, `IDENTIFIED`, `MONITORING`, `RESOLVED` |
| `incident_services` | incident_id, service_id; PK(both) | ≥ 1 per incident |
| `incident_responders` | incident_id, user_id; PK(both) | |
| `timeline_entries` | id PK, incident_id, kind, actor_user_id, message TEXT, visibility NULL, created_at | index (incident_id, created_at) |
| `action_items` | id PK, incident_id, description, owner_user_id, type, status, created_at | type ∈ `MITIGATION`, `FOLLOW_UP`; status ∈ `OPEN`, `DONE` |
| `postmortems` | incident_id PK → incidents, impact, root_cause, went_well, to_improve (TEXT, default ''), created_by, created_at, updated_at | |

### Seed data
- **Services (6):** Checkout API (Payments), Auth Service (Identity), Search (Discovery), Notifications (Platform), Web Frontend (Web), Orders DB (Data).
- **Team members (4):** Priya Shah (IC), Marco Rossi (RESPONDER), Lena Kim (RESPONDER), Sam Patel (COMMS).
- **Demo incidents (2):** one active SEV2 "Checkout errors spiking" (IC Priya, responder Marco, one stakeholder update, one open mitigation action); one resolved SEV3 "Search latency degraded" (declared 2 h before seed time, resolved 30 min later), with timeline entries matching their history.

## Interfaces
- `openDb(path: string): Database`. Runs schema + seed-if-empty.
- `createApp({ db, now = () => new Date() }): express.Application`.
- `GET /api/services` → `200 [{ id, name, team }]` sorted by name (requires session, SPEC-002).
- `GET /api/health` → `200 { ok: true }` (no session).
- Env: `PORT`, `DB_PATH` in `.env.example`.
- `README.md`: prerequisites (Node 20/22), install, run, test, lint, reset data (delete `data/incidents.db`).

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Unknown `/api/*` route | 404 `{ error: 'Not found' }` |
| Malformed JSON body | 400 `{ error: 'Invalid JSON body' }` |
| Unhandled exception | 500 `{ error: 'Internal server error' }`, logged to console with stack |
| `DB_PATH` folder missing | Created automatically |

## Edge cases
- Restarting the server does not reseed or duplicate services/users (seed only runs on an empty `services` table).
- Deleting the DB file resets the app to seed state.

## Test approach
| Test | Type | Covers |
|---|---|---|
| Fresh DB has ≥ 5 services; `GET /api/services` returns them | integration | REQ-F-003 |
| Data written via one `openDb(file)` is readable after closing and reopening the same file; seed not duplicated | integration (temp file) | REQ-NF-002 |
| Unknown route → 404 JSON; bad JSON → 400 | integration | REQ-NF-005 |
| `npm install && npm run dev` starts both (manual check, recorded in README) | manual | REQ-NF-001 |

## Changelog
- 2026-12-22 — created
