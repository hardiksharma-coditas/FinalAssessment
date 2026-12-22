# Tasks

## Phase gates
| Phase | Status | Date | Note |
|---|---|---|---|
| 1. Analysis | approved | 2026-12-22 | All Q-001–Q-010 answered; ~40-min small-scale build |
| 2. Requirements | approved | 2026-12-22 | requirements.md approved (21 functional, 8 non-functional REQs; REQ-F-019 revised to fetch on navigation + focus) |
| 3. Plan & Specs | approved | 2026-12-22 | Stack A (Node + Express + React + SQLite) chosen by user; plan.md + SPEC-001–008 written |
| 4. Tasks | approved | 2026-12-22 | 17 tasks across M1–M4 + final verification; approved by user |
| 5. Development | complete | 2026-12-22 | All 17 tasks done; 214 tests passing, lint clean |

## Progress
todo: 0 · in-progress: 0 · done: 17 · blocked: 0

## Task list
| ID | Title | Spec | Milestone | Depends on | Size | Status | Notes |
|---|---|---|---|---|---|---|---|
| T-001 | Project setup: `package.json` (ESM, scripts dev/test/lint/format), Express + Vite skeleton with `/api` proxy, `concurrently`, ESLint + Prettier, Vitest config (node + jsdom), `.env.example`, `.gitignore` (`data/`, `node_modules`), `README.md`, `GET /api/health` + smoke test | SPEC-001 | M1 | — | S | done | Built `package.json`, `server/app.js` (`createApp`) + `index.js`, `client/` (Vite root, `/api` proxy), `vitest.config.js` (server/client projects), ESLint flat config (`.claude/` ignored), Prettier, `.env.example`, `.gitignore`, README. Tests: `tests/server/health.test.js`, `tests/client/app.test.jsx`. `npm run dev` smoke-checked (API, proxy, UI). Deps as listed in coding-standards plus `globals` (ESLint flat-config globals). npm 11 skipped esbuild's postinstall; Vite works without it. Not a git repo: `git init` suggested |
| T-002 | Data store: `schema.sql`, `openDb(path)` (mkdir, FK, WAL, schema, seed-if-empty), `seed.js` (6 services, 4 team members, 2 demo incidents), `createApp({ db, now })`, error + 404 middleware, `GET /api/services`; tests for seed, persistence across reopen, 404/bad JSON | SPEC-001 | M1 | T-001 | M | done | Built `server/schema.sql` (CHECK constraints for enums), `db.js` (`openDb(path, { now })`: mkdir, FK, WAL for files, schema, seed if `services` empty), `seed.js` (6 services, 4 team members, active SEV2 + resolved SEV3 with matching timeline/update/action), `constants.js`, `middleware/errors.js` (`HttpError`, 404, bad JSON 400, too-large 413, 500), `routes/meta.js` (`GET /api/services`). Tests: `tests/server/dataStore.test.js` (seed, persistence across reopen with a temp file, 404/400/500) + `helpers.js` (`makeTestApp`, movable fake clock). Restart smoke check: no duplicate seed. Added dep `better-sqlite3` (planned SQLite driver). `GET /api/services` gets the session check in T-003 |
| T-003 | Session & permissions (server): `POST /api/session`, `GET /api/me`, `GET /api/users`, session middleware (`X-User-Id` → 401), `permissions.js` (`canDeclare`, `canEdit`, `canPostUpdate`, `canJoin`, `permissionsFor`), `ForbiddenError` → 403; unit + integration tests | SPEC-002 | M1 | T-002 | M | done | Built `server/permissions.js` (pure rules on `{ icUserId, responderIds }` + `assertNotStakeholder`/`assertCanEdit`/`assertCanPostUpdate` throwing 403 with SPEC-002 messages), `middleware/session.js` (`loadUser` resolves `X-User-Id` on every `/api` request; `requireUser` added per protected route so 404s and public status routes need no session), `routes/session.js` (`POST /api/session` find-or-create by case-insensitive name + role, `GET /api/me`), `GET /api/users` in `meta.js`, `validation.js` (`validateLogin`), error classes in `errors.js`. `GET /api/services` now needs a session. Tests: `permissions.test.js` (13, every role × rule), `session.test.js` (23: login/reuse/A-008, field errors, 401 cases, users list). The table-driven Stakeholder 403 test across all write routes stays in T-016 |
| T-004 | Client shell: `api.js` (header, error parsing, 401 → login), `session.js` (localStorage), router + `RequireUser`, `LoginPage` with field errors, `Header` with name · role and "Log out / switch role"; client tests for login error and logout | SPEC-002 | M1 | T-001, T-003 | M | done | Built `client/src/session.js` (localStorage + `SessionContext`), `api.js` (`X-User-Id`, `ApiError` with fields, 401 → clear + handler), `App.jsx` (routes, Layout, 401 → /login), `RequireUser`, `Header` (Name · Role, Log out / switch role; Log in link when anonymous), `LoginPage`, `components/Feedback.jsx`. `main.jsx` wraps in `BrowserRouter` with v7 future flags. Tests: `tests/client/app.test.jsx` (redirect, field error, login, logout, 401, header) |
| T-005 | `useFreshData` hook: fetch on mount/deps/`location.key`, refetch on focus/visibility (deduped 500 ms), latest-wins, `setData`, no timers; client tests incl. fake-timer "no polling" test | SPEC-008 | M1 | T-001 | S | done | `client/src/hooks/useFreshData.js`: mount/deps fetch, focus + visibilitychange refetch deduped 500 ms, latest-wins via request counter (also invalidated by `setData` and on unmount), keeps data on refetch error. Tests: `tests/client/useFreshData.test.jsx` (7, incl. fake-timer no-polling, stale response, hidden tab) |
| T-006 | Declare & list API: `validation.js`, `timeline.js` (`addTimelineEntry` + message builders), `POST /api/incidents` (declarer auto-responder, A-010; `declared` entry), `GET /api/incidents` (ordering, `status`/`severity` filters, `timeToResolveMs`); tests | SPEC-003, SPEC-004 | M2 | T-003 | M | done | Built `server/timeline.js` (`addTimelineEntry` + `messages`), `incidentQueries.js` (shared read model: detail, list with one services query, `timeToResolveMs`), `routes/incidents.js` (`POST`/`GET /api/incidents`), validators in `validation.js`. Filters kept (not dropped). Tests: `declareAndList.test.js`, `timeline.test.js` |
| T-007 | Incident detail + lifecycle API: `GET /api/incidents/:id` (full detail + `permissions`), `PATCH` status/severity (resolved_at set/cleared, no-op = no entry); tests | SPEC-004 | M2 | T-006 | M | done | `GET /api/incidents/:id` (detail + permissions), `PATCH` status/severity (status first; resolved_at set/cleared; no-op writes nothing). Each write runs change + entry in one `db.transaction` and returns the fresh detail. Tests: `incidentDetail.test.js` |
| T-008 | People & notes API: `PUT …/ic`, `POST`/`DELETE …/responders`, `POST …/join`, `POST …/notes`, with validation (unknown/stakeholder user) and timeline entries; tests incl. REQ-F-018 join flow | SPEC-004 | M2 | T-007 | M | done | `PUT …/ic` (null unassigns), `POST`/`DELETE …/responders`, `POST …/join`, `POST …/notes`; unknown/stakeholder user → 400 `fields.userId`; not-a-responder → 404. Tests in `incidentDetail.test.js` incl. REQ-F-018 join flow and self-removal |
| T-009 | List & declare UI: `IncidentListPage` (table, filters in query string, empty states), `DeclareIncidentPage` (single form, field errors), `SeverityBadge`/`StatusBadge` with text labels, `format.js` (`formatDateTime`, `formatDuration`) + unit tests | SPEC-003 | M2 | T-004, T-005, T-006 | M | done | `IncidentListPage` (table, filters in query string, both empty states, Declare hidden for Stakeholder), `DeclareIncidentPage` (single form, field errors, keeps values), `components/Badges.jsx` (SeverityBadge/StatusBadge with text), `format.js` (labels, `formatDateTime`, `formatDuration`), `styles.css`. Tests: `format.test.js`, `pages.test.jsx` |
| T-010 | Incident page UI: header + badges, `PeoplePanel` (IC select, add/remove responders), status/severity controls, `NoteForm`, `Timeline`, "Join as responder"; controls driven by `permissions`; state replaced from mutation responses | SPEC-004, SPEC-008 | M2 | T-008, T-009 | M | done | `IncidentPage` (header, facts, links, Join, Create/View postmortem), `PeoplePanel`, `StatusSeverityControls`, `TextPostForms.jsx` (`NoteForm`, `UpdateForm`), `Timeline`; controls from `permissions`; mutations replace state via `setData`. Tests in `pages.test.jsx` (status change, read-only viewer, join, Comms view) |
| T-011 | Updates & status API: `POST …/updates` (INTERNAL/STAKEHOLDER, COMMS allowed), `GET /api/status`, `GET /api/status/:id` (explicit field list, no session); tests for visibility and overview | SPEC-005 | M3 | T-007 | M | done | `POST …/updates` (COMMS allowed via `assertCanPostUpdate`), `routes/status.js`: `GET /api/status`, `GET /api/status/:id` built from explicit fields, no session. Tests: `updatesAndStatus.test.js` (incl. no internal text / names leak) |
| T-012 | Updates & status UI: `UpdateForm` on incident page, `StatusOverviewPage` (`/status`), `StatusPage` (`/status/:id`, reachable without login, no controls), header "Status" link; client test that the status page has no inputs | SPEC-005 | M3 | T-010, T-011 | M | done | `UpdateForm` (Internal default / Stakeholder), `pages/StatusPages.jsx` (`StatusOverviewPage`, `StatusPage`, public routes, no controls), header Status link (also shown when logged out). Tests in `pages.test.jsx` (no inputs/buttons, newest first, all-clear, not found) |
| T-013 | Action items API + UI: `POST …/actions`, `PATCH …/actions/:actionId` with timeline entries; `ActionItems` component (add form, Mark done / Reopen); tests | SPEC-006 | M3 | T-010 | M | done | `POST …/actions`, `PATCH …/actions/:actionId` with entries and no-op rule; open-first ordering; `ActionItems` component (table, Mark done / Reopen, add form, owner defaults to current user). Tests: `actions.test.js`, toggle test in `pages.test.jsx` |
| T-014 | Postmortem API: `POST`/`GET`/`PUT /api/incidents/:id/postmortem`, computed pre-fill (summary, severity, services, start/resolve, `durationMs`, timeline, actions), 409 rules; tests | SPEC-007 | M4 | T-013 | M | done | `routes/postmortems.js`: POST (403, then 409 checks), GET, PUT (sections must be strings ≤ 10,000, empty allowed); pre-fill computed on read; no timeline entries. Tests: `postmortem.test.js` (incl. reopened incident) |
| T-015 | Postmortem UI: "Create postmortem" / "View postmortem" on incident page, `PostmortemPage` with read-only pre-fill and editable sections + Save (read-only for non-editors) | SPEC-007 | M4 | T-012, T-014 | M | done | `PostmortemPage`: read-only pre-fill, editable sections for editors (draft kept across focus refetches), Save + "Saved <time>", plain text for others, reopened state. Tests in `pages.test.jsx` |
| T-016 | Cross-cutting tests: table-driven Stakeholder 403 across every write route; unassigned-user 403 on editor routes; NF-004 perf test (100 incidents, 1,000 entries, list + detail < 1 s) | SPEC-002, SPEC-003 | M4 | T-014 | S | done | `tests/server/crossCutting.test.js`: Stakeholder 403 on all 12 write routes (table checked for completeness), unassigned-user 403 on the 10 editor routes, 401 without session, NF-004 perf (100 incidents / 1,000 entries; list + detail < 1 s) |
| T-017 | Final verification: `npm test` + lint clean; manual end-to-end run (declare → assign → update → act → resolve → postmortem; stakeholder read-only; tab-focus refetch); check every acceptance criterion; finish README (setup, run, test, reset data, guest-identity caveat) | all | M4 | T-015, T-016 | S | done | `npm test` 214/214 (171 server, 43 client); lint + Prettier clean; `npm run build` OK. Scripted end-to-end over HTTP through the Vite proxy on a scratch DB (declare → assign → status/severity → stakeholder + internal updates → action → note → 409 before resolve → resolve → postmortem create/save → stakeholder read-only → status page hides internal update → resolved left out of overview): 17/17 passed. UI flows covered by jsdom tests; no manual click-through in a real browser. README: usage, roles, guest-identity caveat, layout. Opted into React Router v7 future flags (removes test warnings) |

**Critical path:** T-001 → T-002 → T-003 → T-006 → T-007 → T-008 → T-010 → T-013 → T-014 → T-015 → T-017
(T-004, T-005, T-009 run alongside before T-010; T-011/T-012 alongside T-013; T-016 before T-017.)

## Coverage
| REQ | Spec(s) | Task(s) | Covered? |
|---|---|---|---|
| REQ-F-001 | SPEC-002 | T-003, T-004 | ✅ |
| REQ-F-002 | SPEC-002 | T-004 | ✅ |
| REQ-F-003 | SPEC-001 | T-002, T-009 | ✅ |
| REQ-F-004 | SPEC-003 | T-006, T-009 | ✅ |
| REQ-F-005 | SPEC-003 | T-006, T-009 | ✅ |
| REQ-F-006 | SPEC-004 | T-007, T-010 | ✅ |
| REQ-F-007 | SPEC-004 | T-007, T-010 | ✅ |
| REQ-F-008 | SPEC-004 | T-008, T-010 | ✅ |
| REQ-F-009 | SPEC-004, SPEC-006 | T-006, T-007, T-008, T-013 | ✅ |
| REQ-F-010 | SPEC-004 | T-008, T-010 | ✅ |
| REQ-F-011 | SPEC-005 | T-011, T-012 | ✅ |
| REQ-F-012 | SPEC-005 | T-011, T-012 | ✅ |
| REQ-F-013 | SPEC-005 | T-011, T-012 | ✅ |
| REQ-F-014 | SPEC-006 | T-013 | ✅ |
| REQ-F-015 | SPEC-007 | T-014, T-015 | ✅ |
| REQ-F-016 | SPEC-007 | T-014, T-015 | ✅ |
| REQ-F-017 | SPEC-002 | T-003, T-004, T-016 | ✅ |
| REQ-F-018 | SPEC-002, SPEC-004 | T-003, T-008, T-010, T-016 | ✅ |
| REQ-F-019 | SPEC-008 | T-005, T-010 | ✅ |
| REQ-F-020 | SPEC-003 | T-006, T-009 | ✅ (Could) |
| REQ-F-021 | SPEC-003, SPEC-007 | T-006, T-009, T-014 | ✅ (Could) |
| REQ-NF-001 | SPEC-001 | T-001, T-017 | ✅ |
| REQ-NF-002 | SPEC-001 | T-002 | ✅ |
| REQ-NF-003 | SPEC-003 | T-009, T-017 | ✅ |
| REQ-NF-004 | SPEC-003 | T-016 | ✅ |
| REQ-NF-005 | SPEC-001, SPEC-002 | T-002, T-003, T-016 | ✅ |
| REQ-NF-006 | all | every task ships tests; T-017 | ✅ |
| REQ-NF-007 | SPEC-003 | T-009 | ✅ |
| REQ-NF-008 | SPEC-001 | T-001, T-017 | ✅ |

No uncovered requirements.

## Changelog
- 2026-12-22 — workspace set up; awaiting problem statement
- 2026-12-22 — Phase 4: 17 tasks and coverage table created
- 2026-12-22 — Phase 4 gate approved; Phase 5 started
- 2026-12-22 — T-001 done
- 2026-12-22 — T-002 done
- 2026-12-22 — T-003 done
- 2026-12-22 — T-004 to T-017 done (built in dependency order: server tasks, then client, then cross-cutting tests and verification); Phase 5 complete
