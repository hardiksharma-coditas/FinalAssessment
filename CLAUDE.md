# Final Assessment — Spec-Driven Workflow

This folder is set up for **spec-driven development**. When a problem statement is shared, follow the phases below **in order**, stopping for the user's approval at every gate.

```
Phase 1 Analysis  →  Phase 2 Requirements  →  Phase 3 Plan & Specs  →  Phase 4 Tasks  →  Phase 5 Development
   (gate)               (gate)                   (gate)                    (gate)          (task by task)
```

## Trigger
- If the user pastes a problem statement (or anything that reads like one) and `docs/problem-statement/original.md` is still the empty placeholder → start **Phase 1** using the `analyze-problem` skill.
- Otherwise, run `/project-status` logic first to find the current phase, and continue from there.

## Phases and skills
| Phase | Skill | Output |
|---|---|---|
| 1. Analysis | `/analyze-problem` | `docs/problem-statement/original.md`, `docs/problem-statement/analysis.md` |
| 2. Requirements | `/write-requirements` | `docs/requirements.md` |
| 3. Plan & Specs | `/create-plan-specs` | `docs/plan.md`, `docs/specs/SPEC-xxx-*.md`, stack section in `.claude/rules/coding-standards.md` |
| 4. Tasks | `/create-tasks` | `tasks.md` |
| 5. Development | `/implement-task [T-xxx]` | code + tests, `tasks.md` status updates |
| any | `/project-status` | current phase, gate state, task progress |

## Rules (always apply)
- [.claude/rules/workflow.md](.claude/rules/workflow.md) — phase order, gates, change control
- [.claude/rules/documentation.md](.claude/rules/documentation.md) — doc formats, IDs, traceability
- [.claude/rules/coding-standards.md](.claude/rules/coding-standards.md) — code quality; stack section added in Phase 3
- [.claude/rules/git-and-tracking.md](.claude/rules/git-and-tracking.md) — task tracking and commits

## Key constraints
- **No code before `tasks.md` is approved.**
- **Tech stack is decided in Phase 3**, by the user, from 2–3 options Claude proposes. Never assume one earlier.
- Templates for every document live in [docs/templates/](docs/templates/).
- Conversations are exported automatically to `conversations/sessionN/` by a hook — do not edit those files by hand.

## Project state
The phase gate log lives at the top of [tasks.md](tasks.md) (`## Phase gates`). Update it when a gate is approved.
