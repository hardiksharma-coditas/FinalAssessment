---
name: create-plan-specs
description: Phase 3 of the spec-driven workflow. Use after requirements are approved to decide the tech stack with the user, write docs/plan.md, and write one spec per feature/module in docs/specs/.
---

# Phase 3 — Plan, tech stack, and specs

## Preconditions
- Phase 2 gate approved. Read `docs/requirements.md`.

## Step A — Tech-stack decision (ask the user)
1. Propose **2–3 stack options**. For each: languages/frameworks, storage, hosting/run model, testing tools, pros, cons, fit against key REQ-NF items and any constraints in the problem statement. Give a recommendation with a one-line reason.
2. Ask the user to choose (use AskUserQuestion when available). **Do not proceed until they pick.**
3. Record the decision in `docs/plan.md` → `## Tech-stack decision` (options considered, choice, rationale, date).
4. Replace the `## Stack-specific standards` placeholder in `.claude/rules/coding-standards.md` with concrete standards for the chosen stack (versions, structure, naming, formatter/linter, test framework, run/test commands).

## Step B — Plan
Fill `docs/plan.md` from `docs/templates/plan.template.md`: approach, architecture outline (components and how they interact — a mermaid diagram is welcome), project folder structure, data model overview, milestones (each listing REQs delivered), risks and mitigations, testing strategy.

## Step C — Specs
For each feature/module, create `docs/specs/SPEC-xxx-<name>.md` from `docs/templates/spec.template.md`: purpose, REQs covered, behaviour/flows, data model, interfaces (API endpoints, function signatures, UI screens), validation and error cases, edge cases, test approach. Keep specs implementation-ready but not code.

## Self-check
Every Must/Should REQ is covered by at least one spec. List any uncovered REQ explicitly.

## Report and stop
Summarise the chosen stack, milestones, and the spec list (ID → title → REQs). Ask for approval. On approval, log the gate in `tasks.md` and move to `/create-tasks`.
