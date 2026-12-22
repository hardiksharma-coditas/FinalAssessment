---
name: analyze-problem
description: Phase 1 of the spec-driven workflow. Use when the user pastes or shares a new problem statement, assignment, or project brief, or asks to analyze one. Saves it verbatim and writes a structured analysis with clarifying questions, then stops for approval.
---

# Phase 1 — Analyze the problem statement

## Steps
1. **Save verbatim.** Write the problem statement exactly as given to `docs/problem-statement/original.md` under a `# Original problem statement` heading, with a line `_Received: <date>_`. Do not fix typos or reformat. If `original.md` already has content, ask before overwriting.
2. **Analyze.** Fill `docs/problem-statement/analysis.md` from `docs/templates/analysis.template.md`:
   - One-paragraph summary in your own words
   - Goals / success criteria
   - Users & stakeholders
   - Core capabilities implied by the statement (draft list, not yet REQ IDs)
   - Scope: in / out / unclear
   - Constraints (time, tech, platform, data, evaluation criteria)
   - Assumptions (`A-xxx`) — anything you had to assume
   - Risks (`R-xxx`)
   - Ambiguities & clarifying questions (`Q-xxx`), each with a suggested default answer
   - Evaluation hints: if it is an assessment, note what graders are likely to look for
3. **Report and stop.** In chat: a 5–8 line summary, the list of `Q-xxx` questions (with suggested defaults), and a link to `analysis.md`. Ask the user to answer the questions or approve the defaults.

## Gate
Do **not** start requirements until the user approves. When they answer questions, record the answers in `analysis.md` (Q table → Answer column), then proceed to `/write-requirements` only on approval, and log the gate in `tasks.md`.
