---
name: write-requirements
description: Phase 2 of the spec-driven workflow. Use after the problem analysis is approved to write docs/requirements.md — refined problem statement, functional and non-functional requirements with acceptance criteria and priorities.
---

# Phase 2 — Write requirements

## Preconditions
- Phase 1 gate approved (check `## Phase gates` in `tasks.md`). If not, stop and say so.
- Read `docs/problem-statement/original.md` and `analysis.md` (including answered questions).

## Steps
1. Create `docs/requirements.md` from `docs/templates/requirements.template.md`:
   - **Refined problem statement**: clear, unambiguous restatement (who, what problem, why, what success looks like).
   - **Functional requirements** `REQ-F-xxx`: one behaviour each, MoSCoW priority, Given/When/Then acceptance criteria, source (original statement / Q-xxx answer / assumption).
   - **Non-functional requirements** `REQ-NF-xxx`: performance, security, usability, accessibility, reliability, maintainability, deployment — only those that matter here, each measurable.
   - **Out of scope**, **Assumptions** (carried from analysis), **Glossary**.
2. Self-check: every capability from the analysis maps to at least one REQ; every Must is testable; no REQ prescribes a tech stack unless the problem statement does.
3. **Report and stop**: count of REQs by priority, anything you deliberately left out, link to the file. Ask for approval.

## Gate
On approval, log it in `tasks.md` and move to `/create-plan-specs`.
