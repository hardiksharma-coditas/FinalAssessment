# Incident Manager

A small web app for declaring, coordinating, communicating and reviewing incidents.
Express API + SQLite on the server, React (Vite) in the browser.

Project docs (requirements, plan, specs, tasks) live in [docs/](docs/) and [tasks.md](tasks.md).

## Prerequisites
- Node.js 20 LTS or 22 LTS (newer versions also work) and npm.

## Setup
```bash
npm install
```
Optional: copy `.env.example` to `.env` to change the defaults. Variables are read from the environment:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Port the API listens on |
| `DB_PATH` | `data/incidents.db` | SQLite database file (folder created automatically) |

## Run
```bash
npm run dev
```
Starts the API on http://localhost:3001 and the UI on http://localhost:5173 (the UI proxies `/api` to the API).
Open http://localhost:5173.

On first start the database file is created and filled with demo data: 6 services, 4 team members
(Priya Shah – IC, Marco Rossi and Lena Kim – Responders, Sam Patel – Comms) and 2 demo incidents.
Data you create is kept across restarts.

### Reset data
Stop the server and delete the database file (and its `-wal` / `-shm` companions if present):
```bash
rm data/incidents.db*
```
The next start re-creates it with the demo data.

## Using the app
1. Open http://localhost:5173 and log in with a display name and a role. Use a seeded name (e.g. *Priya Shah*,
   Incident Commander) to act on the demo incidents, or any new name.
2. **Incidents** lists every incident (active first) with optional Status / Severity filters.
   Anyone except a Stakeholder can **Declare incident**; the declarer becomes a responder.
3. On an incident page, its IC and responders can change status/severity, assign people, post updates,
   manage action items and add notes. Everything is recorded on the timeline. Other non-stakeholders see
   **Join as responder**; a Communications Lead can post updates without joining.
4. **Status** (`/status`, `/status/:id`) is the read-only stakeholder view. It shows only *Stakeholder*
   updates and needs no login.
5. Once an incident is **Resolved**, an editor can **Create postmortem**. The summary, duration, timeline and
   action items are pre-filled; the four analysis sections are editable and saved with **Save**.

Pages fetch fresh data when you navigate and when the browser tab regains focus. There is no polling, so
another user's change appears when you return to the tab or reload the page.

### Roles
| Role | Can do |
|---|---|
| Incident Commander / Responder | Declare; edit incidents they are IC or responder on; join others |
| Communications Lead | As above, plus post updates on any incident without joining |
| Stakeholder | Read everything; no changes |

### Guest identity caveat
There is no real authentication (out of scope): the browser stores the chosen user and sends its id in an
`X-User-Id` header. The server enforces all permissions, but anyone can claim any identity. Do not expose
this app to untrusted users.

## Test
```bash
npm test
```
Runs server tests (Vitest + Supertest against an in-memory DB with a fake clock) and client tests
(Vitest + jsdom with a stubbed `fetch`). Includes a performance check (100 incidents, 1,000 timeline entries).

## Lint / format
```bash
npm run lint
npm run format
```

## Project layout
| Path | Contents |
|---|---|
| `server/` | Express API: `app.js` builds the app, `index.js` starts it, `routes/` (session, meta, incidents, status, postmortems), `incidentQueries.js` (read model), `timeline.js`, `permissions.js`, `validation.js` |
| `client/` | React SPA (Vite root): `src/api.js`, `src/hooks/useFreshData.js`, `src/pages/`, `src/components/` |
| `tests/server`, `tests/client` | Vitest suites |
