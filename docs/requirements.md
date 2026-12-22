# Requirements

_Based on: [original.md](problem-statement/original.md), [analysis.md](problem-statement/analysis.md) · Date: 2026-12-22_

## Refined problem statement
When a production system goes down, the engineers responding to it have no shared place to see who is in charge, what is affected, what has been tried, and what the current status is. Stakeholders outside the response team chase engineers for updates, and after the incident the history has to be pieced together from chat logs to write a postmortem.

We will build a **small, locally-run incident management web app** (target build time ~40 minutes, Q-001). A user enters as a guest, picks a role, and can then:
1. declare an incident with a severity and affected services,
2. assign an incident commander (IC) and responders,
3. move the incident through a standard lifecycle,
4. post updates — internal ones for responders and stakeholder-facing ones shown on a read-only status page,
5. track action items with owners, and
6. produce a postmortem that is pre-filled from the incident's automatic timeline.

**Success:** a user can run one incident end-to-end (declare → assign → update → act → resolve → postmortem) in the app, and a stakeholder can see current status without editing anything.

## Functional requirements
| ID | Requirement | Priority | Source |
|---|---|---|---|
| REQ-F-001 | The system shall let a user enter via a "Login as guest" action, giving a display name and choosing a role: Incident Commander, Responder, Communications Lead, or Stakeholder. | Must | Q-002 |
| REQ-F-002 | The system shall let a signed-in user log out / switch role, returning to the guest login screen. | Must | Q-002 |
| REQ-F-003 | The system shall provide a pre-seeded list of services (name, owning team) that can be selected as affected by an incident. | Must | original ("what's broken"), A-006 |
| REQ-F-004 | The system shall let a non-Stakeholder user declare an incident with a title, severity (SEV1–SEV4), one or more affected services, and a description. | Must | original, Q-003, Q-008 |
| REQ-F-005 | The system shall show a list of incidents with title, severity, status, affected services, IC, and declared time, active incidents first. | Must | original ("understand what's broken") |
| REQ-F-006 | The system shall let an editor change an incident's status among Investigating, Identified, Monitoring, Resolved; a new incident starts as Investigating. | Must | Q-008 |
| REQ-F-007 | The system shall let an editor change an incident's severity. | Must | Q-008 |
| REQ-F-008 | The system shall let an editor assign an IC and add/remove responders from the list of known users. | Must | original ("coordinate people"), Q-003 |
| REQ-F-009 | The system shall automatically add a timestamped, attributed timeline entry when an incident is declared and when its status, severity, IC, responders, or action items change. | Must | original ("document what happened") |
| REQ-F-010 | The system shall let an editor add a free-text note to the incident timeline. | Must | original |
| REQ-F-011 | The system shall let an editor post an update marked either Internal or Stakeholder; updates appear on the timeline. | Must | original ("communicate updates") |
| REQ-F-012 | The system shall provide a read-only status page per incident showing title, severity, status, affected services, and Stakeholder updates only (newest first). | Must | Q-005 |
| REQ-F-013 | The system shall provide a read-only status overview listing all non-resolved incidents with severity, status, and latest Stakeholder update. | Should | Q-005 |
| REQ-F-014 | The system shall let an editor create action items on an incident with a description, owner, and type (Mitigation or Follow-up), and mark them Open or Done. | Must | original ("track actions") |
| REQ-F-015 | The system shall let an editor create a postmortem for a Resolved incident, pre-filled with: summary, severity, affected services, start/resolve times and duration, full timeline, and action items. | Must | original ("document what happened") |
| REQ-F-016 | The system shall let an editor fill in and save the postmortem's free-text sections: Impact, Root cause, What went well, What could be improved. | Must | original |
| REQ-F-017 | The system shall make the app read-only for users with the Stakeholder role (no declare, edit, update, note, action, or postmortem controls). | Must | Q-003, Q-005 |
| REQ-F-018 | The system shall restrict edits on an incident to its IC and assigned responders, plus the Communications Lead role for updates; other users see it read-only with a "Join as responder" action. | Should | Q-003 |
| REQ-F-019 | Every page shall load fresh data from the server each time the user navigates to it (route change) and whenever the browser tab regains focus, and shall reflect the user's own changes immediately after each action, without a full page reload. No background polling or server push. | Should | Q-004 (revised by user) |
| REQ-F-020 | The incident list shall be filterable by status and severity. | Could | analysis |
| REQ-F-021 | The incident list and postmortem shall show time-to-resolve for resolved incidents. | Could | analysis |

"Editor" = a signed-in non-Stakeholder user (narrowed by REQ-F-018 if implemented).

### Acceptance criteria
**REQ-F-001**
- Given I am not signed in, when I open the app, then I see a "Login as guest" screen with a name field and a role choice.
- Given I enter a name and pick a role, when I click "Login as guest", then I land on the incident list and my name and role are shown in the header.
- Given the name is empty, when I click "Login as guest", then I see an error and am not signed in.

**REQ-F-002**
- Given I am signed in, when I click "Log out / switch role", then I return to the guest login screen.

**REQ-F-003**
- Given the app has started for the first time, when I open the declare-incident form, then at least 5 seeded services are available to select.

**REQ-F-004**
- Given I am a non-Stakeholder, when I submit title, severity, ≥1 service, and description, then an incident is created with status Investigating and I am taken to its page.
- Given the title is empty or no service is selected, when I submit, then I see a field-level error and nothing is created.
- Given I am a Stakeholder, when I view the list, then no "Declare incident" control is shown and the server rejects a declare request.

**REQ-F-005**
- Given incidents exist in various states, when I open the list, then non-resolved incidents appear before resolved ones, each showing title, severity, status, services, IC, and declared time.

**REQ-F-006**
- Given an incident in Investigating, when an editor sets it to Identified, then the status shows Identified and a timeline entry records the change, who made it, and when.
- Given an editor sets status to Resolved, when saved, then the resolved time is recorded.
- Given a status value outside the four allowed, when submitted, then it is rejected with an error.

**REQ-F-007**
- Given an incident at SEV3, when an editor sets SEV1, then the severity shows SEV1 and a timeline entry records the change.

**REQ-F-008**
- Given an incident, when an editor assigns a user as IC, then that user is shown as IC and a timeline entry records it.
- Given an incident, when an editor adds or removes a responder, then the responder list updates and a timeline entry records it.

**REQ-F-009**
- Given any change listed in REQ-F-009, when it is saved, then exactly one timeline entry is added with timestamp, actor name, and a readable description (e.g. "Alice changed status Investigating → Identified").
- Given an incident page, when I view the timeline, then entries are in chronological order.

**REQ-F-010**
- Given an editor, when they submit a non-empty note, then it appears on the timeline with their name and time.
- Given an empty note, when submitted, then it is rejected.

**REQ-F-011**
- Given an editor, when they post an update marked Stakeholder, then it appears on the timeline and on the incident's status page.
- Given an editor, when they post an update marked Internal, then it appears on the timeline but not on the status page.

**REQ-F-012**
- Given an incident with internal and stakeholder updates, when anyone opens its status page, then only stakeholder updates are shown, newest first, along with title, severity, status, and services, and no edit controls are present.

**REQ-F-013**
- Given two active and one resolved incident, when I open the status overview, then exactly the two active incidents are listed with severity, status, and latest stakeholder update (or "No updates yet").

**REQ-F-014**
- Given an editor, when they add an action item with description, owner, and type, then it appears in the incident's action list as Open and on the timeline.
- Given an open action item, when an editor marks it Done, then its status shows Done and a timeline entry records it.
- Given an empty description, when submitted, then it is rejected.

**REQ-F-015**
- Given an incident that is not Resolved, when I view it, then the "Create postmortem" control is not available (and the server rejects the request).
- Given a Resolved incident, when an editor clicks "Create postmortem", then a postmortem opens showing title, severity, services, start time, resolve time, duration, the full timeline, and all action items.

**REQ-F-016**
- Given a postmortem, when an editor fills in Impact, Root cause, What went well, What could be improved and saves, then the text persists after reload.
- Given a saved postmortem, when anyone opens it, then all sections are readable.

**REQ-F-017**
- Given I am signed in as Stakeholder, when I open any page, then no create/edit controls are visible, and any write request I make is rejected with an authorization error.

**REQ-F-018**
- Given I am a Responder not assigned to an incident, when I open it, then edit controls are hidden and a "Join as responder" button is shown.
- Given I click "Join as responder", then I am added to responders (with a timeline entry) and edit controls appear.

**REQ-F-019**
- Given another user changed an incident, when I navigate to that incident's page (or to the list / status page), then I see the latest data.
- Given I post an update, note, action, or status change, when the action succeeds, then the page shows the change immediately without a full page reload.
- Given I am on an incident page and switch to another browser tab while someone else changes the incident, when I return to the app's tab, then the page refetches and shows the latest data.
- Given I stay on a focused page without navigating, then no background requests are made.

**REQ-F-020**
- Given incidents of mixed status and severity, when I filter by "SEV1" and "Investigating", then only matching incidents are listed.

**REQ-F-021**
- Given an incident declared at 10:00 and resolved at 11:30, when I view the list or its postmortem, then time-to-resolve shows 1h 30m.

## Non-functional requirements
| ID | Category | Requirement (measurable) | Priority |
|---|---|---|---|
| REQ-NF-001 | Deployment | The app runs locally on a developer machine with ≤ 2 documented commands after cloning (install + start); no cloud services or API keys needed. | Must |
| REQ-NF-002 | Reliability | Incident data (incidents, timeline, updates, actions, postmortems) persists across app restarts. | Must |
| REQ-NF-003 | Usability | A new user can declare an incident within 60 seconds of logging in, using a single form. | Should |
| REQ-NF-004 | Performance | List and incident pages load in < 1 s locally with 100 incidents and 1,000 timeline entries. | Should |
| REQ-NF-005 | Security | All inputs are validated on the server; permission checks (REQ-F-017/018) are enforced server-side, not only hidden in the UI. No secrets are committed. | Must |
| REQ-NF-006 | Maintainability | Automated tests cover the core rules: status/severity changes, timeline generation, update visibility, permission checks, and postmortem pre-fill. All tests pass via one documented command. | Must |
| REQ-NF-007 | Usability | Severity and status are visually distinguished (e.g. colour badges with text labels, not colour alone). | Should |
| REQ-NF-008 | Scope / effort | The Must set is buildable in ~40 minutes; no feature introduces infrastructure beyond a single app and a local data store. | Must |

## Out of scope
- AI features (summaries, postmortem drafting) — Q-006
- Integrations: Slack/Teams, email/SMS, PagerDuty, monitoring/alert ingestion — Q-007, A-003
- Real authentication, passwords, SSO, user administration — Q-002
- On-call scheduling and paging
- Public (internet-facing) status page — Q-005
- Hosting / cloud deployment — Q-009
- Service catalog management UI (services are seeded only)
- Multi-tenant / organisations, mobile apps, localisation
- Live/real-time updates (polling, SSE, WebSockets) — replaced by fetch-on-navigation per user decision (REQ-F-019)

## Assumptions
- A-001: Web application used by one internal engineering organisation.
- A-002: Small scale — tens of users, hundreds of incidents.
- A-003: Incidents are declared manually by a person.
- A-004: No external notification channels.
- A-005: English-only, desktop browser first.
- A-006: Seed data (services, a few demo incidents) is acceptable.
- A-007: The list of "known users" for assignment is everyone who has logged in as guest plus a few seeded team members. _(new)_
- A-008: The guest's chosen role is global for their session; per-incident roles (IC, responder) are assignments on the incident. _(new)_
- A-009: Timestamps are stored in UTC and displayed in the browser's local time. _(new)_
- A-010: The user who declares an incident is automatically added as a responder, so they can edit it under REQ-F-018; the IC starts unassigned until set. _(added in Phase 3)_

## Glossary
| Term | Meaning |
|---|---|
| Incident | A production problem being actively managed in the app |
| Severity (SEV1–SEV4) | Impact level; SEV1 = most severe (full outage), SEV4 = minor |
| Status | Lifecycle stage: Investigating → Identified → Monitoring → Resolved |
| Incident Commander (IC) | Person coordinating the response to one incident |
| Responder | Person assigned to work on an incident |
| Communications Lead | Role that writes stakeholder-facing updates |
| Stakeholder | Read-only viewer (support, management, other teams) |
| Timeline | Chronological, attributed log of everything that happened on an incident |
| Update | A message posted on an incident; Internal (responders) or Stakeholder (shown on status page) |
| Action item | A task with an owner; Mitigation (during incident) or Follow-up (after) |
| Postmortem | Document written after resolution explaining what happened and what to improve |
| Editor | A signed-in non-Stakeholder user allowed to change an incident |

## Changelog
- 2026-12-22 — created
- 2026-12-22 — REQ-F-019 revised: fetch fresh data on route change and after own actions, instead of 10 s auto-refresh (user decision)
- 2026-12-22 — REQ-F-019: added refetch when the browser tab regains focus (user decision); no manual Refresh button
- 2026-12-22 — added A-010 (declarer auto-added as responder) during Phase 3 design
