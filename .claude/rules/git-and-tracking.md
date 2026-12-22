# Task tracking and git

## tasks.md is the source of truth
- Statuses: `todo` → `in-progress` → `done`; or `blocked` (with reason in Notes).
- Only **one** task is `in-progress` at a time.
- Set `in-progress` before writing code for a task; set `done` only when the Definition of Done in `coding-standards.md` is met.
- Add a short note on completion: what was built, key files, anything deferred.
- New work discovered mid-task becomes a new task (next free T-ID), not scope creep in the current one.
- Update the progress summary counts at the top of `tasks.md` whenever a status changes.

## Git (if the folder is a git repository)
- Commit or push only when the user asks.
- One task per commit where practical. Message format: `T-012: <imperative summary>` with the spec ID in the body.
- Never commit secrets, `.env` files, or `conversations/**/transcript.jsonl` if the user marks them private.
- If the folder is not a git repo, suggest `git init` once at the start of Phase 5; do not run it without approval.
