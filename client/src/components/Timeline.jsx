import { formatDateTime, VISIBILITY_LABELS } from '../format.js';

/** Chronological, attributed list of everything that happened (oldest first). */
export function Timeline({ entries }) {
  if (entries.length === 0) return <p className="empty">No timeline entries yet</p>;
  return (
    <ol className="timeline">
      {entries.map((entry) => (
        <li key={entry.id} className={`entry kind-${entry.kind}`}>
          <div className="entry-meta">
            <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
            <span className="actor">{entry.actor.name}</span>
            {entry.visibility && (
              <span className={`tag visibility-${entry.visibility.toLowerCase()}`}>
                {VISIBILITY_LABELS[entry.visibility]} update
              </span>
            )}
            {entry.kind === 'note' && <span className="tag">Note</span>}
          </div>
          <p className="entry-message">{entry.message}</p>
        </li>
      ))}
    </ol>
  );
}
