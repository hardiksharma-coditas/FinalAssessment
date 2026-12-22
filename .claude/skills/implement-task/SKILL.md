---
name: implement-task
description: Phase 5 of the spec-driven workflow. Use to implement the next task (or a named T-xxx) from tasks.md — mark it in-progress, build and test it against its spec, then mark it done with notes.
argument-hint: "[T-xxx]"
---

# Phase 5 — Implement a task

## Preconditions
- Phase 4 gate approved in `tasks.md`. If not, stop and say so — no code before tasks are approved.

## Steps
1. **Pick the task.** Use the ID given in `$ARGUMENTS`, otherwise the first `todo` task whose dependencies are all `done`. If another task is `in-progress`, finish or ask about it first.
2. **Mark `in-progress`** in `tasks.md`.
3. **Read** the linked spec, its REQs' acceptance criteria, and `.claude/rules/coding-standards.md` (incl. stack section).
4. **Implement** the smallest change that satisfies the spec. If the spec is wrong or incomplete, stop and propose a spec change (change control in `workflow.md`) instead of improvising.
5. **Test**: write/update tests for the acceptance criteria and run them. Run lint/format. Fix failures.
6. **Mark `done`** with a note (what was built, key files, tests added, anything deferred). Update progress counts. New discovered work → new tasks.
7. **Report**: what changed, test results (actual output summary), and the next task. Continue to the next task only if the user has asked for continuous implementation; otherwise ask.
