# Problem Analysis

_Source: [original.md](original.md) · Date: 2026-12-22_

## Summary
When a production system fails, engineering teams lose time to scattered chat threads, unclear ownership, and stale status information. We are asked to build an **incident management product** that gives a team one place to: declare an incident, assign roles (e.g. incident commander), see which services/components are affected, post timestamped status updates for internal and stakeholder audiences, track follow-up actions with owners, and produce a postmortem that documents what happened — largely assembled from the timeline captured during the incident.

## Goals & success criteria
- G-1: **Coordinate people** — any incident has a clear commander and responders; everyone can see who is doing what.
- G-2: **Understand what's broken** — affected services, severity, and current status are visible at a glance.
- G-3: **Communicate updates** — responders post structured updates; stakeholders see a current, readable status without joining the war room.
- G-4: **Track actions** — mitigation tasks and follow-ups have owners and status, and none are lost after resolution.
- G-5: **Document what happened** — an automatic timeline plus a postmortem document, created with minimal extra effort.
- Success: a user can run an incident end-to-end (declare → respond → resolve → postmortem) in the product in a short demo.

## Users & stakeholders
| Who | Needs / interest |
|---|---|
| On-call engineer / responder | Declare quickly, see what to do, log findings without friction |
| Incident commander (IC) | Assign roles and tasks, set severity/status, drive comms |
| Communications lead | Write and publish stakeholder-facing updates |
| Stakeholders (support, management, other teams) | Current status and impact, without noise |
| Engineering manager / reliability lead | Postmortems, follow-up completion, incident history/metrics |
| Assessment graders | Working, well-structured, tested product with traceable docs |

## Core capabilities (draft)
- Declare an incident: title, severity (e.g. SEV1–SEV4), affected service(s), description
- Incident lifecycle states: Investigating → Identified → Monitoring → Resolved (→ Postmortem complete)
- Roles & participants: IC, comms lead, responders; assign/reassign
- Service catalog: list of services/components with owners, linkable to incidents
- Timeline: automatic entries (state/severity/role changes) + manual notes, all timestamped and attributed
- Status updates: internal updates and stakeholder-facing updates; a read-only status view
- Action items: create, assign, set status, during and after the incident (mitigation vs follow-up)
- Postmortem: template pre-filled from incident data and timeline (summary, impact, root cause, what went well/badly, action items)
- Dashboard / list: active incidents, filter by status/severity/service; incident history
- Basic metrics (could): time to acknowledge/resolve, counts by severity

## Scope
| In scope | Out of scope | Unclear |
|---|---|---|
| Web app for declaring and managing incidents | Real monitoring/alerting ingestion (Datadog, Prometheus) | Authentication — real login or simple user selection? (Q-002) |
| Roles, timeline, updates, action items, postmortems | Paging/on-call scheduling (PagerDuty-style) | Real-time updates (live push) vs refresh (Q-004) |
| Service catalog (simple) | Real Slack/Teams/email/SMS delivery | Public status page vs internal stakeholder view (Q-005) |
| Incident list/history and simple metrics | Multi-tenant / org management, billing | AI assistance (summaries, postmortem drafts) (Q-006) |
| | Mobile native apps | Integrations, even mocked (Q-007) |

## Constraints
- Time / deadline: ~40 minutes of build time (Q-001) — keep it small and simple; every need covered, nothing complex.
- Technology / platform: not specified; decided in Phase 3 from options.
- Data: no existing data; seed/demo data will be needed.
- Evaluation criteria: not stated; likely working product, docs quality, traceability, tests, spec-driven process.

## Assumptions
| ID | Assumption | Why |
|---|---|---|
| A-001 | The product is a web application used by an internal engineering org | Most natural fit for "coordinate teams"; no platform named |
| A-002 | Single organisation, small-to-medium team scale (tens of users, hundreds of incidents) | Keeps scope realistic for an assessment |
| A-003 | Incidents are declared manually by a person (no automatic alert ingestion) | Statement says nothing about monitoring integrations |
| A-004 | External notification channels (Slack, email) are out of scope or mocked | Avoids third-party credentials and setup for graders |
| A-005 | English-only UI, desktop browser first | Simplifies build; not mentioned in statement |
| A-006 | Demo/seed data is acceptable to show the product | No real data provided |

## Risks
| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-001 | Scope creep — incident tooling is a large domain (paging, integrations, analytics) | Unfinished core | MoSCoW priorities; Must = end-to-end incident flow only |
| R-002 | Unknown deadline | Over-ambitious plan | Clarify Q-001; build in thin vertical slices |
| R-003 | Real-time collaboration adds complexity | Delays, flaky tests | Default to polling/refresh unless live updates are required |
| R-004 | Auth adds setup friction for graders | Hard to run/demo | Simple user selection or seeded users by default |
| R-005 | AI features depend on API keys/cost | Demo may fail without a key | Make AI optional, behind a feature flag with a non-AI fallback |

## Clarifying questions
| ID | Question | Suggested default | Answer |
|---|---|---|---|
| Q-001 | What is the deadline / time budget for the build? | ~1–2 days of build time; scope to a solid MVP | Small-scale project buildable in ~40 min; covers all five needs with no complex features |
| Q-002 | Is real authentication required (login, passwords/SSO)? | No — seeded users with a simple "act as user" switcher; roles are per-incident | No real auth. A "Login as guest" CTA, then the user picks a role to explore the app |
| Q-003 | Who should be able to declare incidents and edit them? | Any user can declare; IC and assigned responders edit; no admin permission model | Default accepted |
| Q-004 | Must updates appear live for all viewers (real-time push)? | Should-have: auto-refresh/polling every few seconds; true push is a Could | Default accepted, then revised in Phase 2: no polling/push — fetch fresh data on every route change and after own actions |
| Q-005 | Is a stakeholder-facing status view needed, and is it public? | Yes — an internal read-only status page per incident and an overview page; not public internet | Default accepted |
| Q-006 | Should the product use AI (e.g. summarise timeline, draft postmortem)? | Could-have: optional AI postmortem draft/summary; product fully works without it | Not for now → Won't |
| Q-007 | Any integrations required (Slack, PagerDuty, monitoring, email)? | None real; Won't for MVP (possibly a mocked webhook as a Could) | Not for now → Won't |
| Q-008 | Severity levels and incident states — use a standard scheme? | SEV1–SEV4; Investigating → Identified → Monitoring → Resolved; postmortem tracked separately | Yes — default accepted |
| Q-009 | How must the product be delivered/run (local, Docker, hosted)? | Runs locally with one or two commands; Docker optional | Local only for now |
| Q-010 | Are there any required technologies or ones to avoid? | No constraint; choose in Phase 3 | No constraint for now |

## Evaluation hints
- End-to-end demo: declare → assign roles → updates → actions → resolve → postmortem.
- Clear traceability: problem → requirements → specs → tasks → code/tests.
- Quality signals: tests on core logic (state transitions, timeline generation, postmortem pre-fill), input validation, clean README.
- Product thinking: sensible MoSCoW scoping, a usable UI, realistic seed data.
- A tasteful use of AI (e.g. postmortem draft) may score well if optional and robust.

## Changelog
- 2026-12-22 — created
- 2026-12-22 — recorded user answers to Q-001–Q-004 and Q-006–Q-010; Q-005 pending
- 2026-12-22 — Q-005 default accepted; Phase 1 approved
