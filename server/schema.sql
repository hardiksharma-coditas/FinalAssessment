CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('IC', 'RESPONDER', 'COMMS', 'STAKEHOLDER')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  team TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS incidents (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL CHECK (severity IN ('SEV1', 'SEV2', 'SEV3', 'SEV4')),
  status TEXT NOT NULL CHECK (status IN ('INVESTIGATING', 'IDENTIFIED', 'MONITORING', 'RESOLVED')),
  ic_user_id INTEGER REFERENCES users (id),
  declared_by INTEGER NOT NULL REFERENCES users (id),
  declared_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS incident_services (
  incident_id INTEGER NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services (id),
  PRIMARY KEY (incident_id, service_id)
);

CREATE TABLE IF NOT EXISTS incident_responders (
  incident_id INTEGER NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users (id),
  PRIMARY KEY (incident_id, user_id)
);

CREATE TABLE IF NOT EXISTS timeline_entries (
  id INTEGER PRIMARY KEY,
  incident_id INTEGER NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  actor_user_id INTEGER NOT NULL REFERENCES users (id),
  message TEXT NOT NULL,
  visibility TEXT CHECK (visibility IS NULL OR visibility IN ('INTERNAL', 'STAKEHOLDER')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_timeline_incident_created
  ON timeline_entries (incident_id, created_at);

CREATE TABLE IF NOT EXISTS action_items (
  id INTEGER PRIMARY KEY,
  incident_id INTEGER NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  owner_user_id INTEGER NOT NULL REFERENCES users (id),
  type TEXT NOT NULL CHECK (type IN ('MITIGATION', 'FOLLOW_UP')),
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'DONE')),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_action_items_incident ON action_items (incident_id);

CREATE TABLE IF NOT EXISTS postmortems (
  incident_id INTEGER PRIMARY KEY REFERENCES incidents (id) ON DELETE CASCADE,
  impact TEXT NOT NULL DEFAULT '',
  root_cause TEXT NOT NULL DEFAULT '',
  went_well TEXT NOT NULL DEFAULT '',
  to_improve TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
