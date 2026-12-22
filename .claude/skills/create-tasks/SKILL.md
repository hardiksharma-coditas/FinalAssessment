---
name: create-tasks
description: Phase 4 of the spec-driven workflow. Use after plan and specs are approved to break specs into small, ordered, trackable tasks in tasks.md with a requirements coverage table.
---

# Phase 4 — Create tasks

## Preconditions
- Phase 3 gate approved. Read `docs/plan.md` and all of `docs/specs/`.

## Steps
1. Fill the task table in `tasks.md` (keep the existing `## Phase gates` section intact; structure per `docs/templates/tasks.template.md`):
   - `T-001` is project setup/scaffolding for the chosen stack (incl. README, lint, test runner).
   - Each task: ID, title, SPEC ref, milestone, depends-on, size (S/M/L — L should be split), status `todo`, notes.
   - Tasks are small enough to finish and test in one sitting; ordered by dependency and milestone.
   - Include tasks for tests/integration, docs/README, and final verification against acceptance criteria.
2. Fill the **coverage table**: REQ → SPEC(s) → T(s). Flag any REQ with no task.
3. Update the progress summary counts.

## Report and stop
Show the task count per milestone, the critical path, and any coverage gaps. Ask for approval. On approval, log the gate and move to `/implement-task`.
