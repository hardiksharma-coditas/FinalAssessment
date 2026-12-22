export const ROLES = ['IC', 'RESPONDER', 'COMMS', 'STAKEHOLDER'];

export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];

export const STATUSES = ['INVESTIGATING', 'IDENTIFIED', 'MONITORING', 'RESOLVED'];

// Used in server-generated timeline messages ("changed status Investigating → Identified").
export const STATUS_LABELS = {
  INVESTIGATING: 'Investigating',
  IDENTIFIED: 'Identified',
  MONITORING: 'Monitoring',
  RESOLVED: 'Resolved',
};

export const VISIBILITIES = ['INTERNAL', 'STAKEHOLDER'];

export const ACTION_TYPES = ['MITIGATION', 'FOLLOW_UP'];

export const ACTION_STATUSES = ['OPEN', 'DONE'];

export const JSON_BODY_LIMIT = '100kb';

export const DEFAULT_DB_PATH = 'data/incidents.db';

export const DEFAULT_PORT = 3001;
