# Plan

_Based on: [requirements.md](requirements.md) · Date: 2026-12-22_

## Tech-stack decision
| Option | Stack | Pros | Cons | Fit |
|---|---|---|---|---|
| A | Node 20 + Express REST API, SQLite (better-sqlite3), React 18 + Vite + React Router; Vitest + Supertest | One language; fastest scaffold; refetch on route change/focus (REQ-F-019) fits an SPA well; permission checks in middleware | Two layers to wire (API + SPA); native SQLite module on Windows (prebuilt binaries normally used) | Good on NF-001 (2 commands), NF-002 (SQLite file), NF-005, NF-006, NF-008 |
| B | Python + Flask + Jinja + htmx, sqlite3 (stdlib); pytest | Least code; no build step; nothing native to compile | "No full page reload" after actions (REQ-F-019) needs htmx swaps; UI less interactive | Good on NF-001/002/008; weaker on REQ-F-019 |
| C | Next.js 14 (App Router, server actions), SQLite via Prisma; Vitest | One framework for UI + API | Heaviest dependencies; Next's caching works against "always fresh" data; Prisma migrate step | Riskiest for NF-008 (~40 min) |

**Chosen:** A — Node + Express + React — **Rationale:** fastest to build within the ~40-minute budget, one language, and refetching on navigation and tab focus is simple in an SPA. — **Decided by:** user, 2026-12-22

## Approach
- One repo, one `package.json`: an Express API (`server/`) and a React SPA (`client/`) served by the Vite dev server, which proxies `/api` to Express.
- SQLite file database (`data/incidents.db`), schema created and seeded automatically on first start (NF-001, NF-002, REQ-F-003).
- Guest "session" = a user row. The client keeps the user in `localStorage` and sends `X-User-Id` on every request. This is not real authentication (out of scope, Q-002), but the server always resolves the user and checks permissions (NF-005).
- All business rules (validation, permissions, timeline generation) live in server modules that are unit/integration tested. The UI only hides controls, using permission flags the API returns.
- Every change that REQ-F-009 lists goes through one function, `addTimelineEntry`, inside the same DB transaction as the change. This gives "exactly one entry".
- Data freshness (REQ-F-019): a `useFreshData` hook fetches on mount/route change and on window focus. Mutations return the updated resource so the page re-renders right away. No timers.

## Architecture
```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>pages + useFreshData]
  end
  subgraph Node
    V[Vite dev server<br/>:5173] -->|proxy /api| API[Express app :3001]
    API --> MW[session + error middleware]
    API --> R[routes: session, meta, incidents, status, postmortems]
    R --> P[permissions.js]
    R --> VAL[validation.js]
    R --> TL[timeline.js]
    R --> DB[(SQLite<br/>data/incidents.db)]
  end
  UI --> V
```
| Component | Responsibility | Specs |
|---|---|---|
| `server/db.js`, `schema.sql`, `seed.js` | Open DB, create schema, seed services/users/demo incidents | SPEC-001 |
| `server/app.js`, `server/index.js` | Build Express app (`createApp({ db, now })`), start server | SPEC-001 |
| `server/middleware/session.js`, `server/permissions.js` | Resolve the user from `X-User-Id`; role and per-incident permission rules | SPEC-002 |
| `server/routes/session.js`, `meta.js` | Guest login, current user, users list, services list | SPEC-001, SPEC-002 |
| `server/routes/incidents.js` | Declare, list, detail, status/severity, IC/responders, join, notes, updates, actions | SPEC-003, SPEC-004, SPEC-005, SPEC-006 |
| `server/timeline.js` | Write attributed, timestamped timeline entries | SPEC-004 |
| `server/routes/status.js` | Read-only status overview + per-incident status page | SPEC-005 |
| `server/routes/postmortems.js` | Create/read/save postmortem with computed pre-fill | SPEC-007 |
| `client/src/hooks/useFreshData.js` | Fetch on navigation + focus; no polling | SPEC-008 |
| `client/src/pages/*` | Login, list, declare, incident, status overview, status page, postmortem | SPEC-002 … SPEC-007 |

## Project structure
```
.
├── package.json            # scripts: dev, test, lint, format
├── .env.example            # PORT, DB_PATH
├── README.md
├── data/                   # SQLite file (git-ignored)
├── server/
│   ├── index.js            # starts the server
│   ├── app.js              # createApp({ db, now })
│   ├── db.js               # openDb(path), schema + seed on first run
│   ├── schema.sql
│   ├── seed.js
│   ├── constants.js        # SEVERITIES, STATUSES, ROLES, ACTION_TYPES
│   ├── validation.js
│   ├── permissions.js
│   ├── timeline.js
│   ├── middleware/{session.js, errors.js}
│   └── routes/{session.js, meta.js, incidents.js, status.js, postmortems.js}
├── client/
│   ├── index.html
│   ├── vite.config.js      # proxy /api → :3001
│   └── src/
│       ├── main.jsx, App.jsx, api.js, session.js, format.js
│       ├── hooks/useFreshData.js
│       ├── components/{Header, SeverityBadge, StatusBadge, Timeline, ...}.jsx
│       └── pages/{Login, IncidentList, DeclareIncident, Incident, StatusOverview, StatusPage, Postmortem}Page.jsx
└── tests/
    ├── server/*.test.js    # Supertest against createApp with in-memory DB
    └── client/*.test.jsx   # useFreshData, format helpers
```

## Data model overview
| Entity | Key fields | Relationships |
|---|---|---|
| `users` | id, name, role (`IC`/`RESPONDER`/`COMMS`/`STAKEHOLDER`), created_at | seeded team members + guests (A-007) |
| `services` | id, name, team | seeded only |
| `incidents` | id, title, description, severity (`SEV1`–`SEV4`), status, ic_user_id?, declared_by, declared_at, resolved_at? | → users (IC, declarer) |
| `incident_services` | incident_id, service_id | many-to-many |
| `incident_responders` | incident_id, user_id | many-to-many |
| `timeline_entries` | id, incident_id, kind, actor_user_id, message, visibility?, created_at | updates are entries with kind `update` + visibility `INTERNAL`/`STAKEHOLDER` |
| `action_items` | id, incident_id, description, owner_user_id, type (`MITIGATION`/`FOLLOW_UP`), status (`OPEN`/`DONE`), created_at | → incident, owner |
| `postmortems` | incident_id (PK), impact, root_cause, went_well, to_improve, created_by, created_at, updated_at | 1–1 with incident; pre-fill is computed when read |

All timestamps are ISO-8601 UTC strings (A-009). Indexes: `timeline_entries(incident_id, created_at)`, `action_items(incident_id)`.

## Milestones
| Milestone | Delivers (REQs) | Specs |
|---|---|---|
| M1 Foundation | REQ-F-001, 002, 003, 017, 019; NF-001, 002, 005, 008 | SPEC-001, SPEC-002, SPEC-008 |
| M2 Core incident | REQ-F-004–010, 018, 020; NF-003, 004, 007 | SPEC-003, SPEC-004 |
| M3 Communication & actions | REQ-F-011, 012, 013, 014 | SPEC-005, SPEC-006 |
| M4 Postmortem | REQ-F-015, 016, 021 | SPEC-007 |
| All | NF-006 (tests with each spec) | all |

The Must set comes first in each milestone. Could items (REQ-F-020, 021) go last within their milestone and can be dropped if time runs out.

## Testing strategy
- **Unit (Vitest):** `permissions.js`, `validation.js`, `timeline.js` message builders, `client/src/format.js` (duration).
- **Integration (Vitest + Supertest):** each API endpoint against `createApp({ db: openDb(':memory:'), now: fakeClock })`. Covers status/severity changes, timeline generation, update visibility, permissions (401/403), postmortem pre-fill (NF-006).
- **Client (Vitest + jsdom + Testing Library):** `useFreshData` refetches on route change and on `focus`, and starts no timers (REQ-F-019).
- **Performance:** one integration test seeds 100 incidents and 1,000 timeline entries and checks that list and detail respond in < 1 s (NF-004).
- **Acceptance:** each REQ's Given/When/Then maps to at least one test named after its REQ ID; final manual end-to-end run (declare → assign → update → act → resolve → postmortem).
- One command: `npm test`.

## Risks & mitigations
| Risk | Mitigation |
|---|---|
| R-101 `better-sqlite3` native install fails on Windows | Use Node 20/22 LTS (prebuilt binaries); fallback is Node's built-in `node:sqlite` (Node ≥ 22.5) behind the same `db.js` API |
| R-102 40-minute budget exceeded | Milestone order puts Musts first; Could items (F-020, F-021) last; minimal styling |
| R-103 Permission rules leak to UI-only | All writes go through `requireEditor` / `requireUpdater` checks on the server; tests cover 403 for each write route |
| R-104 Duplicate or missing timeline entries | Change + entry written in one transaction; no-op changes (same value) write nothing; tests assert entry counts |
| R-105 Guest identity spoofable via header | Accepted: real auth is out of scope (Q-002); documented in README |

## Changelog
- 2026-12-22 — created; stack option A chosen by user
