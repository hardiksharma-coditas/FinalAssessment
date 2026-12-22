# SPEC-004: Incident detail — lifecycle, people, timeline & notes

_Covers: REQ-F-006, REQ-F-007, REQ-F-008, REQ-F-009, REQ-F-010, REQ-F-018 (join) · Milestone: M2 · Status: draft_

## Purpose
The incident page where editors run the response: change status and severity, assign the IC and responders, add notes, and see an automatic, attributed timeline of everything that happened.

## Behaviour / flows
1. **Page `/incidents/:id`** sections: header (title, severity + status badges, services, declared time, resolved time if any, links "Status page" and "Postmortem" when one exists); People (IC, responders); Status & severity controls; Post update (SPEC-005); Action items (SPEC-006); Add note; Timeline (oldest → newest).
2. Controls render from `permissions` (SPEC-002). Read-only viewers see values only; `canJoin` users see a "Join as responder" button.
3. **Status change:** select one of 4 statuses → `PATCH /api/incidents/:id { status }`. Moving to `RESOLVED` sets `resolved_at = now`. Moving from `RESOLVED` to any other status clears `resolved_at`.
4. **Severity change:** select → `PATCH /api/incidents/:id { severity }`.
5. **IC:** select from `GET /api/users` (non-stakeholders) → `PUT /api/incidents/:id/ic { userId }`. `userId: null` unassigns.
6. **Responders:** "Add" picker → `POST …/responders { userId }`; "Remove" per responder → `DELETE …/responders/:userId`.
7. **Join:** `POST …/join` adds the current user as a responder.
8. **Note:** textarea → `POST …/notes { text }`.
9. Every successful write returns the full updated incident detail, which replaces page state immediately (REQ-F-019).

### Timeline generation (`server/timeline.js`)
`addTimelineEntry(db, { incidentId, kind, actor, message, visibility = null, at })`. It is called inside the same transaction as the change. Exactly one entry per change; a no-op change (same value, already a responder, etc.) writes nothing and returns 200 with the unchanged detail.

| Change | kind | message |
|---|---|---|
| Declared | `declared` | `Alice declared SEV2 incident: <title>` |
| Status | `status_changed` | `Alice changed status Investigating → Identified` |
| Severity | `severity_changed` | `Alice changed severity SEV3 → SEV1` |
| IC set/changed/cleared | `ic_changed` | `Alice assigned Bob as incident commander` / `Alice removed Bob as incident commander` |
| Responder added | `responder_added` | `Alice added Bob as responder` |
| Joined | `responder_added` | `Alice joined as responder` |
| Responder removed | `responder_removed` | `Alice removed Bob as responder` |
| Note | `note` | the note text |
| Update / actions | see SPEC-005 / SPEC-006 | |

Timeline order: `created_at ASC, id ASC`. Each entry is returned as `{ id, kind, actor: {id,name}, message, visibility, createdAt }`.

## Data model
`incidents`, `incident_responders`, `timeline_entries` (SPEC-001).

## Interfaces
- `GET /api/incidents/:id` → `200 { id, title, description, severity, status, services, ic, responders: [{id,name,role}], declaredBy, declaredAt, resolvedAt, timeToResolveMs, timeline: [...], actions: [...], hasPostmortem, permissions: { canEdit, canPostUpdate, canJoin } }`.
- `PATCH /api/incidents/:id` `{ status? , severity? }` → `200 detail`. If both fields are sent, two entries are written (status first).
- `PUT /api/incidents/:id/ic` `{ userId: number|null }` → `200 detail`.
- `POST /api/incidents/:id/responders` `{ userId }` → `200 detail`.
- `DELETE /api/incidents/:id/responders/:userId` → `200 detail`.
- `POST /api/incidents/:id/join` → `200 detail`.
- `POST /api/incidents/:id/notes` `{ text }` → `201 detail`.
- Client: `IncidentPage`, `PeoplePanel`, `StatusSeverityControls`, `NoteForm`, `Timeline`.

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Incident id not found | 404 |
| Status not one of 4 / severity not SEV1–4 | 400 field error |
| PATCH with neither field | 400 `{ error: 'Nothing to change' }` |
| IC/responder `userId` unknown | 400 `fields.userId: 'Unknown user'` |
| IC/responder is a Stakeholder | 400 `fields.userId: 'Stakeholders cannot be assigned'` |
| Remove a user who is not a responder | 404 `{ error: 'Not a responder' }` |
| Note empty/whitespace or > 2000 chars | 400 `fields.text` |
| Not an editor (or join as Stakeholder) | 403 (SPEC-002) |

## Edge cases
- No-op changes add no timeline entry (keeps "exactly one entry per change").
- An editor may remove themselves. They then lose edit rights and see "Join as responder".
- The IC can also be in the responders list; both are shown.
- Reopening a resolved incident clears `resolved_at`; an existing postmortem stays readable (SPEC-007).

## Test approach
| Test | Type | Covers |
|---|---|---|
| Investigating → Identified updates status and adds exactly one entry with actor, time, readable message | integration | REQ-F-006, REQ-F-009 |
| → Resolved sets `resolvedAt` (fake clock); reopen clears it | integration | REQ-F-006 |
| Invalid status → 400 | integration | REQ-F-006 |
| SEV3 → SEV1 updates severity + entry | integration | REQ-F-007 |
| Assign IC, add/remove responder each add one entry | integration | REQ-F-008, REQ-F-009 |
| Same-value change adds no entry | integration | REQ-F-009 |
| Timeline returned in chronological order | integration | REQ-F-009 |
| Note added with author/time; empty note → 400 | integration | REQ-F-010 |
| Unassigned responder: 403 on PATCH; join → 200, entry, then PATCH allowed | integration | REQ-F-018 |
| Message builders produce the exact strings above | unit | REQ-F-009 |

## Changelog
- 2026-12-22 — created
