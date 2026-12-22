# SPEC-007: Postmortem

_Covers: REQ-F-015, REQ-F-016, REQ-F-021 (postmortem) · Milestone: M4 · Status: draft_

## Purpose
After an incident is resolved, produce a postmortem that is pre-filled from what the app already knows, so the team only writes the analysis.

## Behaviour / flows
1. On the incident page, "Create postmortem" is shown only when `status = RESOLVED`, `canEdit`, and no postmortem exists. If one exists, a "View postmortem" link is shown to everyone.
2. Create → `POST /api/incidents/:id/postmortem` → navigate to `/incidents/:id/postmortem`.
3. **Postmortem page** shows:
   - **Pre-filled (read-only, computed when read from current incident data):** Summary (title + description), Severity, Affected services, Started (declared_at), Resolved (resolved_at), Duration (`formatDuration`), full Timeline (chronological, including internal updates), Action items (all, with owner/type/status).
   - **Editable sections** (textareas for editors, plain text for others): Impact, Root cause, What went well, What could be improved. A "Save" button → `PUT …/postmortem`, then "Saved <time>" is shown.
4. Creating/saving the postmortem adds no timeline entry (not listed in REQ-F-009).

## Data model
`postmortems` (SPEC-001): one row per incident (`incident_id` PK). Only the four free-text sections and metadata are stored. The pre-fill is computed when read, so it always matches the incident.

## Interfaces
- `POST /api/incidents/:id/postmortem` → `201 postmortem`.
- `GET /api/incidents/:id/postmortem` → `200 postmortem` | 404.
- `PUT /api/incidents/:id/postmortem` `{ impact, rootCause, wentWell, toImprove }` → `200 postmortem`.
- Postmortem shape: `{ incidentId, summary: { title, description }, severity, services, startedAt, resolvedAt, durationMs, timeline: [...], actions: [...], sections: { impact, rootCause, wentWell, toImprove }, createdBy, createdAt, updatedAt, permissions: { canEdit } }`.
- Client: `PostmortemPage`.

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Create when status ≠ RESOLVED | 409 `{ error: 'Incident must be resolved before creating a postmortem' }` |
| Create when one already exists | 409 `{ error: 'Postmortem already exists' }` |
| GET/PUT when none exists | 404 |
| Any section not a string or > 10,000 chars | 400 field error |
| Create/save by non-editor | 403 |

## Edge cases
- Incident reopened after the postmortem was created: the page still loads; Resolved shows "Not resolved (reopened)" and Duration "—"; editing still allowed.
- Sections may be saved empty (partial drafts allowed).

## Test approach
| Test | Type | Covers |
|---|---|---|
| Create on non-resolved → 409; UI hides button | integration + client | REQ-F-015 |
| Create on resolved → pre-fill contains title, severity, services, start, resolve, duration, full timeline, all actions | integration | REQ-F-015 |
| 10:00 → 11:30 gives `durationMs` 5,400,000 / "1h 30m" | integration | REQ-F-021 |
| Save four sections then GET (new request) returns them | integration | REQ-F-016 |
| Stakeholder can GET but PUT → 403 | integration | REQ-F-016, REQ-F-017 |
| Second create → 409 | integration | REQ-NF-005 |

## Changelog
- 2026-12-22 — created
