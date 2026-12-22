# Documentation rules

## Where things live
| Doc | Path | Template |
|---|---|---|
| Original problem statement (verbatim) | `docs/problem-statement/original.md` | — (paste as-is) |
| Analysis | `docs/problem-statement/analysis.md` | `docs/templates/analysis.template.md` |
| Requirements | `docs/requirements.md` | `docs/templates/requirements.template.md` |
| Plan + tech-stack decision | `docs/plan.md` | `docs/templates/plan.template.md` |
| Specs | `docs/specs/SPEC-xxx-<kebab-name>.md` | `docs/templates/spec.template.md` |
| Tasks | `tasks.md` | `docs/templates/tasks.template.md` |

## IDs
- Functional requirements: `REQ-F-001`, `REQ-F-002`, …
- Non-functional requirements: `REQ-NF-001`, …
- Specs: `SPEC-001`, … (file name `SPEC-001-user-auth.md`)
- Tasks: `T-001`, …
- Open questions: `Q-001`, … ; Assumptions: `A-001`, … ; Risks: `R-001`, …
- IDs are never reused or renumbered. Removed items are marked `~~struck~~ (removed: reason)`.

## Traceability
- Every spec lists the `REQ-*` IDs it satisfies.
- Every task lists the `SPEC-*` it implements.
- `tasks.md` contains a coverage table: each REQ → SPEC(s) → T(s). Any REQ without a task is flagged.

## Writing style
- Plain, specific language. Prefer tables and bullet lists over prose.
- Acceptance criteria use **Given / When / Then**.
- Priorities use **MoSCoW** (Must / Should / Could / Won't).
- `original.md` is never edited after it is saved — refinements go in `requirements.md`.
- Each doc ends with a short `## Changelog` (date — change).
