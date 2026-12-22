import { describe, expect, it } from 'vitest';
import {
  JOIN_TO_EDIT,
  STAKEHOLDER_READ_ONLY,
  assertCanEdit,
  assertCanPostUpdate,
  assertNotStakeholder,
  canDeclare,
  isAssigned,
  permissionsFor,
} from '../../server/permissions.js';

const ic = { id: 1, role: 'IC' };
const responder = { id: 2, role: 'RESPONDER' };
const unassignedResponder = { id: 3, role: 'RESPONDER' };
const comms = { id: 4, role: 'COMMS' };
const assignedComms = { id: 5, role: 'COMMS' };
const stakeholder = { id: 6, role: 'STAKEHOLDER' };
// A stakeholder listed as responder (e.g. data from before a rule change) must still be read-only.
const assignedStakeholder = { id: 7, role: 'STAKEHOLDER' };

const incident = { icUserId: 1, responderIds: [2, 5, 7] };

describe('permissions table (SPEC-002)', () => {
  it.each([
    ['IC of the incident', ic, { canEdit: true, canPostUpdate: true, canJoin: true }],
    ['assigned responder', responder, { canEdit: true, canPostUpdate: true, canJoin: false }],
    [
      'unassigned responder',
      unassignedResponder,
      { canEdit: false, canPostUpdate: false, canJoin: true },
    ],
    ['unassigned COMMS', comms, { canEdit: false, canPostUpdate: true, canJoin: true }],
    ['assigned COMMS', assignedComms, { canEdit: true, canPostUpdate: true, canJoin: false }],
    ['STAKEHOLDER', stakeholder, { canEdit: false, canPostUpdate: false, canJoin: false }],
    [
      'STAKEHOLDER listed as responder',
      assignedStakeholder,
      { canEdit: false, canPostUpdate: false, canJoin: false },
    ],
  ])('REQ-F-017/REQ-F-018: %s', (_label, user, expected) => {
    expect(permissionsFor(user, incident)).toEqual(expected);
  });

  it('REQ-F-017: everyone except Stakeholders can declare', () => {
    expect([ic, responder, comms].every(canDeclare)).toBe(true);
    expect(canDeclare(stakeholder)).toBe(false);
  });

  it('isAssigned is true for the IC and responders only', () => {
    expect(isAssigned(ic, incident)).toBe(true);
    expect(isAssigned(responder, incident)).toBe(true);
    expect(isAssigned(unassignedResponder, incident)).toBe(false);
  });

  it('an incident without an IC is editable only by responders', () => {
    const noIc = { icUserId: null, responderIds: [2] };
    expect(permissionsFor(ic, noIc).canEdit).toBe(false);
    expect(permissionsFor(responder, noIc).canEdit).toBe(true);
  });
});

describe('permission assertions', () => {
  it('REQ-F-017: Stakeholders get the read-only message from every assertion', () => {
    const forbidden = { status: 403, message: STAKEHOLDER_READ_ONLY };
    expect(() => assertNotStakeholder(stakeholder)).toThrow(expect.objectContaining(forbidden));
    expect(() => assertCanEdit(assignedStakeholder, incident)).toThrow(
      expect.objectContaining(forbidden),
    );
    expect(() => assertCanPostUpdate(stakeholder, incident)).toThrow(
      expect.objectContaining(forbidden),
    );
  });

  it('REQ-F-018: unassigned non-stakeholders are told to join', () => {
    const forbidden = { status: 403, message: JOIN_TO_EDIT };
    expect(() => assertCanEdit(unassignedResponder, incident)).toThrow(
      expect.objectContaining(forbidden),
    );
    expect(() => assertCanEdit(comms, incident)).toThrow(expect.objectContaining(forbidden));
    expect(() => assertCanPostUpdate(unassignedResponder, incident)).toThrow(
      expect.objectContaining(forbidden),
    );
  });

  it('allowed users pass the assertions', () => {
    expect(() => assertCanEdit(ic, incident)).not.toThrow();
    expect(() => assertCanEdit(responder, incident)).not.toThrow();
    expect(() => assertCanPostUpdate(comms, incident)).not.toThrow();
    expect(() => assertNotStakeholder(unassignedResponder)).not.toThrow();
  });
});
