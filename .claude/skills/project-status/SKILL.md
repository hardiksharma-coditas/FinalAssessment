---
name: project-status
description: Show where the project stands in the spec-driven workflow — current phase, gate approvals, task progress, blockers, and the next action. Use when the user asks for status or when resuming in a new session.
---

# Project status

1. Read `tasks.md` (Phase gates + task table), and check which of these exist with real content: `docs/problem-statement/original.md`, `analysis.md`, `docs/requirements.md`, `docs/plan.md`, `docs/specs/*`.
2. Determine the current phase: the first phase whose gate is not approved.
3. Report concisely:
   - **Current phase** and whether it is awaiting approval
   - **Gates**: table of phase → approved/pending → date
   - **Tasks** (if Phase 4+): counts by status, the in-progress task, blocked tasks with reasons
   - **Coverage gaps**: REQs with no spec or task
   - **Next action**: the exact skill to run next
Do not modify any files.
