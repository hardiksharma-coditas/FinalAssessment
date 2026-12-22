# Coding standards

## General (any stack)
- Implement exactly what the task's spec describes; no speculative features.
- Small, focused functions and modules; clear names over comments. Comment the *why*, not the *what*.
- No hard-coded secrets. Configuration via environment variables with a documented `.env.example`.
- Validate input at system boundaries (API, CLI, UI forms, file input); fail with clear error messages.
- Handle errors explicitly; never swallow exceptions silently.
- Every task ships with tests covering its acceptance criteria (unit at minimum; integration where the spec calls for it).
- Keep the project runnable: a `README.md` with setup, run, and test commands, updated as the project grows.
- Format and lint with the stack's standard tools before marking a task done.
- Avoid adding dependencies without a reason noted in the task notes.

## Definition of done (per task)
- [ ] Acceptance criteria from the linked spec are met
- [ ] Tests written and passing
- [ ] Lint/format clean
- [ ] README / docs updated if behaviour or setup changed
- [ ] `tasks.md` status and notes updated

## Stack-specific standards
_Decided 2026-12-22 — Option A: Node + Express + React (see [docs/plan.md](../../docs/plan.md))._

### Versions & tooling
- Node.js 20 LTS or 22 LTS; npm. JavaScript (ES modules, `"type": "module"`), no TypeScript, to keep within the time budget.
- Server: Express 4, better-sqlite3. Client: React 18, React Router 6, Vite 5.
- Tests: Vitest (+ Supertest for API, jsdom + @testing-library/react for client hooks/components).
- Lint/format: ESLint (recommended + react-hooks plugin) and Prettier (2 spaces, single quotes, semicolons, width 100).
- Dev runner: `concurrently` runs the API (`node --watch server/index.js`) and Vite together.

### Commands (README must list these)
| Purpose | Command |
|---|---|
| Install | `npm install` |
| Run (API :3001 + UI :5173) | `npm run dev` |
| Test | `npm test` |
| Lint / format | `npm run lint` / `npm run format` |

### Structure & naming
- Layout as in plan.md → Project structure. Server code in `server/`, client in `client/src/`, tests in `tests/server` and `tests/client`.
- Files: `camelCase.js` for modules, `PascalCase.jsx` for React components/pages. Constants in `UPPER_SNAKE_CASE` in `server/constants.js`.
- DB columns `snake_case`; JSON API fields `camelCase`. Map them in one place per route module.
- Enum values stored and sent as upper-case codes (`SEV1`, `INVESTIGATING`, `STAKEHOLDER`); display labels mapped in the client.

### Server rules
- `createApp({ db, now })` builds the app without side effects. Only `server/index.js` opens the real DB and listens. Tests use `openDb(':memory:')` and a fake `now`.
- Every write route: validate input → check permission → run the change + timeline entry in **one** `db.transaction` → return the updated resource.
- Errors are JSON `{ error: string, fields?: { [name]: message } }` with status 400 (validation), 401 (no/unknown user), 403 (forbidden), 404 (not found), 409 (state conflict). One error middleware; no stack traces in responses.
- SQL only through prepared statements with parameters; no string-built SQL.
- Config via env: `PORT` (default 3001), `DB_PATH` (default `data/incidents.db`); documented in `.env.example`.

### Client rules
- All HTTP through `client/src/api.js` (adds `X-User-Id`, parses errors).
- Pages load data with `useFreshData`; never use `setInterval`/polling (REQ-F-019).
- Show controls according to the `permissions` object returned by the API; never treat hidden controls as the security boundary.
- Severity/status always shown as a badge with a text label (NF-007).

### Tests
- Name tests after the requirement they verify, e.g. `it('REQ-F-006: records a timeline entry on status change')`.
- Each write endpoint has at least: happy path, validation failure, and permission failure (403 for Stakeholder).
