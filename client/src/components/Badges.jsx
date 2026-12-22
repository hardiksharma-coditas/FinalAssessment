import { STATUS_LABELS } from '../format.js';

// Colour is never the only signal: every badge shows its text label (REQ-NF-007).

export function SeverityBadge({ severity }) {
  return <span className={`badge sev-${severity.toLowerCase()}`}>{severity}</span>;
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge status-${status.toLowerCase()}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
