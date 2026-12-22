import { STATUS_LABELS } from './constants.js';

// Timeline message builders (SPEC-004 / SPEC-006). Kept pure so the exact strings are unit-tested.

const ACTION_TYPE_WORDS = { MITIGATION: 'mitigation', FOLLOW_UP: 'follow-up' };

export const messages = {
  declared: (actor, severity, title) => `${actor} declared ${severity} incident: ${title}`,
  statusChanged: (actor, from, to) =>
    `${actor} changed status ${STATUS_LABELS[from]} → ${STATUS_LABELS[to]}`,
  severityChanged: (actor, from, to) => `${actor} changed severity ${from} → ${to}`,
  icAssigned: (actor, ic) => `${actor} assigned ${ic} as incident commander`,
  icRemoved: (actor, ic) => `${actor} removed ${ic} as incident commander`,
  responderAdded: (actor, responder) => `${actor} added ${responder} as responder`,
  joined: (actor) => `${actor} joined as responder`,
  responderRemoved: (actor, responder) => `${actor} removed ${responder} as responder`,
  actionAdded: (actor, type, owner, description) =>
    `${actor} added ${ACTION_TYPE_WORDS[type]} action for ${owner}: ${description}`,
  actionDone: (actor, description) => `${actor} marked action done: ${description}`,
  actionReopened: (actor, description) => `${actor} reopened action: ${description}`,
};

/** Writes one timeline entry. Call inside the same transaction as the change it records. */
export function addTimelineEntry(db, { incidentId, kind, actor, message, visibility = null, at }) {
  db.prepare(
    `INSERT INTO timeline_entries (incident_id, kind, actor_user_id, message, visibility, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(incidentId, kind, actor.id, message, visibility, at);
}
