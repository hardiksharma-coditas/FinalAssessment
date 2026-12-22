# Workflow rules

## Phase order (strict)
1. **Analysis** → 2. **Requirements** → 3. **Plan & Specs** → 4. **Tasks** → 5. **Development**

A phase starts only when the previous gate is approved by the user. Never skip or merge phases, even if the problem looks simple.

## Gates
- At the end of each phase 1–4: summarise what was produced (file links, key points, open questions) and **stop**. Ask the user to approve or request changes.
- Approval must be explicit ("approved", "go ahead", "yes, continue", or similar). Silence or a new unrelated question is not approval.
- When approved, record it in the `## Phase gates` table in `tasks.md` (phase, date, note).
- If the user asks to skip a gate, comply but record "skipped by user" in the gate table.

## Hard constraints
- **No application code, scaffolding, or dependency installs before Phase 4 is approved.** Small throwaway spikes to evaluate a tech-stack option in Phase 3 are allowed only if the user asks, and must live in a scratch location, not the project.
- **Tech stack is chosen in Phase 3** by the user. Propose 2–3 options with trade-offs; do not pick one silently.
- Do not invent requirements. Anything assumed must be written as an assumption in `analysis.md` or `requirements.md` and surfaced to the user.
- Ambiguities in the problem statement become clarifying questions, not guesses.

## Change control
If a requirement changes after Phase 2 is approved:
1. Update `docs/requirements.md` (mark changed REQs, add a changelog line).
2. Update affected specs in `docs/specs/`.
3. Update/add tasks in `tasks.md`.
4. Tell the user what changed and get approval before continuing development.

## Resuming work
At the start of any new session, determine the current phase from `tasks.md` (Phase gates table + task statuses) before doing anything else.
