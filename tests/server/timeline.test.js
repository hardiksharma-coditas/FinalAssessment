import { describe, expect, it } from 'vitest';
import { messages } from '../../server/timeline.js';

describe('timeline message builders', () => {
  it.each([
    [messages.declared('Alice', 'SEV2', 'DB down'), 'Alice declared SEV2 incident: DB down'],
    [
      messages.statusChanged('Alice', 'INVESTIGATING', 'IDENTIFIED'),
      'Alice changed status Investigating → Identified',
    ],
    [messages.severityChanged('Alice', 'SEV3', 'SEV1'), 'Alice changed severity SEV3 → SEV1'],
    [messages.icAssigned('Alice', 'Bob'), 'Alice assigned Bob as incident commander'],
    [messages.icRemoved('Alice', 'Bob'), 'Alice removed Bob as incident commander'],
    [messages.responderAdded('Alice', 'Bob'), 'Alice added Bob as responder'],
    [messages.joined('Alice'), 'Alice joined as responder'],
    [messages.responderRemoved('Alice', 'Bob'), 'Alice removed Bob as responder'],
    [
      messages.actionAdded('Alice', 'MITIGATION', 'Bob', 'Roll back'),
      'Alice added mitigation action for Bob: Roll back',
    ],
    [
      messages.actionAdded('Alice', 'FOLLOW_UP', 'Bob', 'Add alert'),
      'Alice added follow-up action for Bob: Add alert',
    ],
    [messages.actionDone('Alice', 'Roll back'), 'Alice marked action done: Roll back'],
    [messages.actionReopened('Alice', 'Roll back'), 'Alice reopened action: Roll back'],
  ])('REQ-F-009: builds "%s"', (actual, expected) => {
    expect(actual).toBe(expected);
  });
});
