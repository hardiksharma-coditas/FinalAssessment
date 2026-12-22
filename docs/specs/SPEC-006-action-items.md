# SPEC-006: Action items

_Covers: REQ-F-014, REQ-F-009 (action entries) · Milestone: M3 · Status: draft_

## Purpose
Track who is doing what on an incident: mitigation tasks during the response and follow-ups afterwards.

## Behaviour / flows
1. **Action items** section on the incident page: a table with Description, Owner, Type (Mitigation / Follow-up), and Status (Open / Done), with a toggle button for editors ("Mark done" / "Reopen").
2. Editors see an add form: Description, Owner (select from known non-stakeholder users, default = current user), Type (default Mitigation) → `POST /api/incidents/:id/actions`.
3. Create writes one timeline entry: kind `action_added`, message `Alice added mitigation action for Bob: <description>`.
4. Toggle → `PATCH /api/incidents/:id/actions/:actionId { status }`. It writes one entry: kind `action_done` (`Alice marked action done: <description>`) or `action_reopened` (`Alice reopened action: <description>`). Same status → no-op, no entry.
5. Actions are listed Open first, then by created time.

## Data model
`action_items` (SPEC-001): id, incident_id, description, owner_user_id, type, status (default `OPEN`), created_at.

## Interfaces
- `POST /api/incidents/:id/actions` `{ description, ownerId, type: 'MITIGATION'|'FOLLOW_UP' }` → `201 detail`.
- `PATCH /api/incidents/:id/actions/:actionId` `{ status: 'OPEN'|'DONE' }` → `200 detail`.
- Detail `actions: [{ id, description, owner: {id,name}, type, status, createdAt }]`.
- Client: `ActionItems` component.

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Description empty/whitespace or > 500 chars | 400 `fields.description` |
| Owner unknown or Stakeholder | 400 `fields.ownerId` |
| Type invalid | 400 `fields.type` |
| Status invalid | 400 `fields.status` |
| Action id not on this incident | 404 |
| Not an editor | 403 |

## Edge cases
- Actions can still be added and toggled after the incident is Resolved (follow-ups are usually created then).
- The owner does not need to be a responder.

## Test approach
| Test | Type | Covers |
|---|---|---|
| Add action → appears as OPEN + one `action_added` entry | integration | REQ-F-014, REQ-F-009 |
| Mark done → DONE + one `action_done` entry; same status → no entry | integration | REQ-F-014, REQ-F-009 |
| Empty description → 400 | integration | REQ-F-014 |
| Stakeholder → 403 | integration | REQ-F-017 |
| Action id from another incident → 404 | integration | REQ-NF-005 |

## Changelog
- 2026-12-22 — created
