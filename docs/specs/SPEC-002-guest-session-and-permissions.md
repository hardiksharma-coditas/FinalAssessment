# SPEC-002: Guest session, roles & permissions

_Covers: REQ-F-001, REQ-F-002, REQ-F-017, REQ-F-018, REQ-NF-005 · Milestone: M1 · Status: draft_

## Purpose
Let a person enter as a guest with a name and a role, show who they are, let them log out or switch role, and enforce on the server who may change what.

## Behaviour / flows
1. **Login:** with no stored user, every app route except the status pages (SPEC-005) redirects to `/login`. The form has Display name and Role (radio: Incident Commander, Responder, Communications Lead, Stakeholder). Submitting calls `POST /api/session`.
2. The server finds an existing user with the same name (case-insensitive, trimmed) **and** role, or else creates one. It returns the user. The client stores `{ id, name, role }` in `localStorage` and navigates to `/incidents`.
3. **Header** (all signed-in pages): app name, links (Incidents, Status), "Name · Role label", and a "Log out / switch role" button.
4. **Logout:** clears `localStorage` and navigates to `/login`. Server state is not changed.
5. **Each API request** sends `X-User-Id`. The session middleware loads the user into `req.user`. Unknown or missing user on a protected route → 401. On 401 the client clears the stored user and redirects to `/login`.
6. **Permissions** are computed server-side by `server/permissions.js`. Incident detail responses include `permissions` so the UI shows or hides controls.

### Permission rules
| Action | Allowed for |
|---|---|
| View incidents, list, postmortems | any signed-in user |
| View status overview / status page | anyone (no session needed) |
| Declare incident | role ≠ STAKEHOLDER |
| Change status/severity, assign IC, add/remove responders, add note, add/update action, create/save postmortem | role ≠ STAKEHOLDER **and** (user is the incident's IC **or** a responder) |
| Post update (Internal or Stakeholder) | the editors above, **or** role = COMMS |
| Join as responder | role ≠ STAKEHOLDER and not already a responder |

"Editor" in other specs means `canEdit(user, incident)` from this table.

## Data model
Uses `users` (SPEC-001). No server-side session table: the stored user id is the session (real auth is out of scope, Q-002; spoofing accepted, plan R-105).

## Interfaces
- `POST /api/session` `{ name, role }` → `201 { user: { id, name, role } }` (or `200` when the user already exists).
- `GET /api/me` → `200 { user }` | 401.
- `GET /api/users` → `200 [{ id, name, role }]` sorted by name: every known user (A-007), used for IC/responder/owner pickers.
- `server/permissions.js`:
  - `canDeclare(user): boolean`
  - `isAssigned(user, incident): boolean` (IC or responder)
  - `canEdit(user, incident): boolean`
  - `canPostUpdate(user, incident): boolean`
  - `canJoin(user, incident): boolean`
  - `permissionsFor(user, incident) → { canEdit, canPostUpdate, canJoin }`
- Middleware: `requireUser`, plus route helpers `assertCanEdit(req.user, incident)` / `assertCanPostUpdate(…)` that throw `ForbiddenError` → 403.
- UI: `LoginPage` (`/login`), `Header`, `RequireUser` route wrapper.

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Name empty/whitespace | 400 `{ fields: { name: 'Name is required' } }`; UI shows the field error and stays on login |
| Name > 50 chars | 400 field error |
| Role not one of the four | 400 `{ fields: { role: 'Choose a role' } }` |
| Missing/unknown `X-User-Id` on protected route | 401 `{ error: 'Please log in' }` |
| Stakeholder calls any write endpoint | 403 `{ error: 'Stakeholders have read-only access' }` |
| Unassigned non-stakeholder calls an editor-only endpoint | 403 `{ error: 'Join the incident as a responder to make changes' }` |

## Edge cases
- The same name with a different role creates a separate user (A-008: role is per session identity).
- A stored user whose id no longer exists (DB was reset) → 401 → back to login.
- A Comms Lead who is not assigned sees the update form but not the other edit controls, plus "Join as responder".

## Test approach
| Test | Type | Covers |
|---|---|---|
| Login with name+role returns user; same name+role reuses id | integration | REQ-F-001 |
| Empty name → 400 with field error | integration | REQ-F-001 |
| Logout clears stored user and shows login (client) | client | REQ-F-002 |
| Permission table: each rule true/false for IC, responder, unassigned responder, COMMS, STAKEHOLDER | unit | REQ-F-017, REQ-F-018 |
| Stakeholder gets 403 on every write route (table-driven over all routes) | integration | REQ-F-017, REQ-NF-005 |
| Unassigned responder gets 403 on edit routes; detail returns `canJoin: true` | integration | REQ-F-018 |
| No header → 401 | integration | REQ-NF-005 |

## Changelog
- 2026-12-22 — created
