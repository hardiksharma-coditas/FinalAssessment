import { ForbiddenError } from './middleware/errors.js';

// Permission rules from SPEC-002. `incident` is `{ icUserId, responderIds }`.

export const STAKEHOLDER_READ_ONLY = 'Stakeholders have read-only access';
export const JOIN_TO_EDIT = 'Join the incident as a responder to make changes';

const isStakeholder = (user) => user.role === 'STAKEHOLDER';

export function isResponder(user, incident) {
  return incident.responderIds.includes(user.id);
}

export function isAssigned(user, incident) {
  return incident.icUserId === user.id || isResponder(user, incident);
}

export function canDeclare(user) {
  return !isStakeholder(user);
}

export function canEdit(user, incident) {
  return !isStakeholder(user) && isAssigned(user, incident);
}

export function canPostUpdate(user, incident) {
  return canEdit(user, incident) || user.role === 'COMMS';
}

export function canJoin(user, incident) {
  return !isStakeholder(user) && !isResponder(user, incident);
}

export function permissionsFor(user, incident) {
  return {
    canEdit: canEdit(user, incident),
    canPostUpdate: canPostUpdate(user, incident),
    canJoin: canJoin(user, incident),
  };
}

/** For writes not tied to an assignment (declare, join): only Stakeholders are refused. */
export function assertNotStakeholder(user) {
  if (isStakeholder(user)) throw new ForbiddenError(STAKEHOLDER_READ_ONLY);
}

export function assertCanEdit(user, incident) {
  assertNotStakeholder(user);
  if (!canEdit(user, incident)) throw new ForbiddenError(JOIN_TO_EDIT);
}

export function assertCanPostUpdate(user, incident) {
  assertNotStakeholder(user);
  if (!canPostUpdate(user, incident)) throw new ForbiddenError(JOIN_TO_EDIT);
}
