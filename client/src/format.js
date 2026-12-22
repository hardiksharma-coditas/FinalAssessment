// Display labels for the upper-case codes the API sends, plus date/duration formatting.

export const ROLE_LABELS = {
  IC: 'Incident Commander',
  RESPONDER: 'Responder',
  COMMS: 'Communications Lead',
  STAKEHOLDER: 'Stakeholder',
};

export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];

export const STATUS_LABELS = {
  INVESTIGATING: 'Investigating',
  IDENTIFIED: 'Identified',
  MONITORING: 'Monitoring',
  RESOLVED: 'Resolved',
};

export const STATUSES = Object.keys(STATUS_LABELS);

export const VISIBILITY_LABELS = { INTERNAL: 'Internal', STAKEHOLDER: 'Stakeholder' };

export const ACTION_TYPE_LABELS = { MITIGATION: 'Mitigation', FOLLOW_UP: 'Follow-up' };

export const ACTION_STATUS_LABELS = { OPEN: 'Open', DONE: 'Done' };

/** Local date and time, e.g. "22 Dec 2026, 10:00"; "—" when missing. */
export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

const MINUTE = 60 * 1000;

/** "Xd Yh Zm" without leading zero units: 90 min → "1h 30m", under a minute → "0m". */
export function formatDuration(ms) {
  if (ms == null || ms < 0) return '—';
  const totalMinutes = Math.floor(ms / MINUTE);
  const units = [
    [Math.floor(totalMinutes / 1440), 'd'],
    [Math.floor((totalMinutes % 1440) / 60), 'h'],
    [totalMinutes % 60, 'm'],
  ];
  const first = units.findIndex(([value]) => value > 0);
  if (first === -1) return '0m';
  return units
    .slice(first)
    .map(([value, unit]) => `${value}${unit}`)
    .join(' ');
}
