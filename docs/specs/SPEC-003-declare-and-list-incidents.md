# SPEC-003: Declare incident & incident list

_Covers: REQ-F-004, REQ-F-005, REQ-F-020, REQ-F-021 (list), REQ-NF-003, REQ-NF-004, REQ-NF-007 · Milestone: M2 · Status: draft_

## Purpose
Let an editor declare an incident with a single short form, and let everyone see all incidents, active ones first, with optional filters.

## Behaviour / flows
1. **List (`/incidents`):** table with Title (link to `/incidents/:id`), Severity badge, Status badge, Services (comma-separated), IC (or "Unassigned"), Declared (local time), Time to resolve (resolved only, e.g. "1h 30m"; "—" otherwise).
2. Order: non-resolved first, then resolved; inside each group, newest `declared_at` first.
3. Filters (Could): Status select (All + 4) and Severity select (All + 4) above the table. Changing a filter updates the query string (`?status=…&severity=…`) and refetches. An empty result shows "No incidents match these filters".
4. "Declare incident" button is shown only when `canDeclare` (role ≠ Stakeholder).
5. **Declare (`/incidents/new`):** one form with Title, Severity (default SEV3), Affected services (checkbox list from `GET /api/services`), Description. On submit → `POST /api/incidents` → on 201 navigate to `/incidents/:id`.
6. On create, in one transaction, the server: inserts the incident (status `INVESTIGATING`, `declared_at = now`, `declared_by = user`, IC null), links services, **adds the declarer as a responder** (A-010), and writes one timeline entry: kind `declared`, message `"<name> declared SEV2 incident: <title>"`.

## Data model
`incidents`, `incident_services`, `incident_responders`, `timeline_entries` (SPEC-001).

## Interfaces
- `GET /api/incidents?status=&severity=` → `200 [{ id, title, severity, status, services: [{id,name}], ic: {id,name}|null, declaredAt, resolvedAt, timeToResolveMs|null }]`.
- `POST /api/incidents` `{ title, severity, serviceIds: number[], description }` → `201 { incident: <detail per SPEC-004> }`.
- Client: `IncidentListPage`, `DeclareIncidentPage`, `SeverityBadge`, `StatusBadge`; `format.js`: `formatDateTime(iso)`, `formatDuration(ms)`.
- Badges (NF-007): text label always shown; colours SEV1 red, SEV2 orange, SEV3 yellow, SEV4 grey; Investigating red, Identified orange, Monitoring blue, Resolved green.
- `formatDuration(ms)`: `"Xd Yh Zm"` dropping leading zero units; `< 1 min` → `"0m"`. 90 min → `"1h 30m"`.

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Title empty/whitespace or > 200 chars | 400 `fields.title`; nothing created |
| Severity not SEV1–SEV4 | 400 `fields.severity` |
| `serviceIds` empty or not an array | 400 `fields.serviceIds: 'Select at least one service'` |
| Unknown service id | 400 `fields.serviceIds: 'Unknown service'` |
| Description empty or > 5000 chars | 400 `fields.description` |
| Stakeholder declares | 403 (SPEC-002) |
| Invalid filter value | 400 `{ error: 'Invalid filter' }` |

UI shows each field error under its field and keeps the entered values.

## Edge cases
- Duplicate service ids in the request are de-duplicated.
- Title/description are trimmed before storing.
- List with zero incidents shows "No incidents yet".

## Test approach
| Test | Type | Covers |
|---|---|---|
| Declare creates INVESTIGATING incident, links services, declarer is responder, one `declared` timeline entry | integration | REQ-F-004, REQ-F-009 |
| Empty title / no services → 400, no row inserted | integration | REQ-F-004 |
| Stakeholder declare → 403 | integration | REQ-F-004, REQ-F-017 |
| List orders active before resolved and returns all listed fields | integration | REQ-F-005 |
| Filter `severity=SEV1&status=INVESTIGATING` returns only matches | integration | REQ-F-020 |
| `timeToResolveMs` = 5,400,000 for 10:00→11:30; `formatDuration` → "1h 30m" | integration + unit | REQ-F-021 |
| 100 incidents + 1,000 timeline entries: list and detail each < 1 s | integration | REQ-NF-004 |
| Badges render text labels | client | REQ-NF-007 |

## Changelog
- 2026-12-22 — created
