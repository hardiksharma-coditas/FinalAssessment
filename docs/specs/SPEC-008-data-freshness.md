# SPEC-008: Data freshness (fetch on navigation and focus)

_Covers: REQ-F-019 · Milestone: M1 · Status: draft_

## Purpose
Make sure every page shows current data without polling or server push. Data is fetched when the user navigates to a page, when the tab regains focus, and right after the user's own actions.

## Behaviour / flows
1. `useFreshData(loader, deps)` runs `loader()` on mount and whenever `deps` change (route params, filters). It returns `{ data, error, loading, setData, reload }`.
2. React Router mounts the page component on route change, so every navigation (including to the same incident from the list) triggers a fresh fetch. Pages key on `location.key` so navigating to the same route also refetches.
3. It subscribes to `window` `focus` and to `document` `visibilitychange` (when it becomes `visible`) and calls `reload()`. Two events firing together within 500 ms cause only one fetch.
4. After a successful mutation, the page calls `setData(responseDetail)` with the resource the API returned. No full page reload.
5. Responses that arrive out of order are ignored: only the latest request's result is applied. Requests still in flight are ignored after unmount.
6. While refetching, existing data stays on screen (no flicker). A refetch error shows a small inline banner and keeps the last data.
7. No `setInterval`, `setTimeout` loops, SSE, or WebSockets.

## Data model
None.

## Interfaces
- `client/src/hooks/useFreshData.js`: `useFreshData(loader: () => Promise<T>, deps: any[]) → { data: T|null, error: Error|null, loading: boolean, setData(T), reload() }`.
- Used by: IncidentListPage, IncidentPage, StatusOverviewPage, StatusPage, PostmortemPage, DeclareIncidentPage (services).

## Validation & error handling
| Case | Expected behaviour |
|---|---|
| Loader rejects with 401 | `api.js` clears the session and redirects to `/login` |
| Loader rejects with 404 | Page shows "Not found" with a link back to the list |
| Other error | Inline error banner; last data kept |

## Edge cases
- The focus event fires while the first load is still in flight: no duplicate request is applied (latest-wins).
- A hidden tab does not fetch; it fetches once when it becomes visible.

## Test approach
| Test | Type | Covers |
|---|---|---|
| Loader called once on mount; again when deps change | client (jsdom) | REQ-F-019 |
| Dispatching `focus` calls loader again; `focus` + `visibilitychange` together → one call | client | REQ-F-019 |
| With fake timers, advancing 60 s triggers no calls | client | REQ-F-019 |
| `setData` updates rendered data without calling loader | client | REQ-F-019 |
| Stale response (earlier request resolving later) is ignored | client | REQ-F-019 |

## Changelog
- 2026-12-22 — created
