# SPEC-005: Updates & stakeholder status pages

_Covers: REQ-F-011, REQ-F-012, REQ-F-013 · Milestone: M3 · Status: draft_

## Purpose
Let responders and the Communications Lead post updates, either Internal or Stakeholder, and give stakeholders a read-only view that only shows Stakeholder updates.

## Behaviour / flows
1. **Post update** (incident page, shown when `canPostUpdate`): textarea + visibility radio (Internal default / Stakeholder) → `POST /api/incidents/:id/updates`.
2. The server writes one timeline entry: kind `update`, `visibility` = `INTERNAL` | `STAKEHOLDER`, message = update text. The timeline shows it with a "Internal" or "Stakeholder" label.
3. **Status page `/status/:id`** (no edit controls; works with or without login): title, severity + status badges, services, "Last updated <time>" (newest stakeholder update, else declared time), and the list of Stakeholder updates **newest first** (time + text; author name not shown). If there are none: "No updates yet".
4. **Status overview `/status`**: all non-resolved incidents ordered by severity (SEV1 first) then newest declared. Each row shows title (link to `/status/:id`), severity, status, and latest stakeholder update text + time, or "No updates yet". If there are none: "All systems operational — no active incidents".
5. The incident page links to its status page; the header has a "Status" link.

## Data model
Updates are `timeline_entries` rows with `kind = 'update'` and non-null `visibility`. No separate table.

## Interfaces
- `POST /api/incidents/:id/updates` `{ text, visibility: 'INTERNAL'|'STAKEHOLDER' }` → `201 detail` (SPEC-004 shape).
- `GET /api/status` → `200 [{ id, title, severity, status, latestUpdate: { text, createdAt } | null }]` (no session required).
- `GET /api/status/:id` → `200 { id, title, severity, status, services: [{id,name}], declaredAt, resolvedAt, updates: [{ text, createdAt }] }` (no session required).
- Client: `UpdateForm`, `StatusOverviewPage`, `StatusPage`.

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Text empty/whitespace or > 2000 chars | 400 `fields.text` |
| Visibility missing/invalid | 400 `fields.visibility` |
| Not editor and not COMMS (incl. Stakeholder) | 403 |
| `/api/status/:id` unknown id | 404; UI shows "Incident not found" |

## Edge cases
- Status responses must never contain internal updates, notes, actions, or user names. They are built from an explicit field list, not from the full detail object.
- A resolved incident's status page is still viewable (shows Resolved); it is only left out of the overview.

## Test approach
| Test | Type | Covers |
|---|---|---|
| Stakeholder update appears on timeline and on `/api/status/:id` | integration | REQ-F-011 |
| Internal update appears on timeline, not on status page | integration | REQ-F-011, REQ-F-012 |
| Status page lists only stakeholder updates, newest first, with title/severity/status/services | integration | REQ-F-012 |
| COMMS (unassigned) can post update but gets 403 on PATCH | integration | REQ-F-018 |
| Stakeholder posting update → 403 | integration | REQ-F-017 |
| Overview with 2 active + 1 resolved returns exactly the 2 active, latest update or null | integration | REQ-F-013 |
| StatusPage renders no buttons/inputs | client | REQ-F-012 |

## Changelog
- 2026-12-22 — created
