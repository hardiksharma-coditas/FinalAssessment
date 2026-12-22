import {
  ACTION_STATUSES,
  ACTION_TYPES,
  ROLES,
  SEVERITIES,
  STATUSES,
  VISIBILITIES,
} from './constants.js';
import { HttpError, ValidationError } from './middleware/errors.js';

export const NAME_MAX_LENGTH = 50;
export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 5000;
export const TEXT_MAX_LENGTH = 2000;
export const ACTION_MAX_LENGTH = 500;
export const SECTION_MAX_LENGTH = 10000;

/** Throws ValidationError with every field problem at once, so forms can show them together. */
function throwIfErrors(fields) {
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);
}

const trimmedString = (value) => (typeof value === 'string' ? value.trim() : '');

/** Returns an error message for a required, trimmed text field, or null when valid. */
function textError(value, label, max) {
  if (!value) return `${label} is required`;
  if (value.length > max) return `${label} must be ${max} characters or fewer`;
  return null;
}

function collect(fields, name, message) {
  if (message) fields[name] = message;
}

export function validateLogin(body) {
  const { name, role } = body ?? {};
  const fields = {};
  const trimmed = trimmedString(name);

  if (!trimmed) fields.name = 'Name is required';
  else if (trimmed.length > NAME_MAX_LENGTH)
    fields.name = `Name must be ${NAME_MAX_LENGTH} characters or fewer`;
  if (!ROLES.includes(role)) fields.role = 'Choose a role';

  throwIfErrors(fields);
  return { name: trimmed, role };
}

/** Positive integer id from a route param or body value; null when it is not one. */
export function parseId(value) {
  const n = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** `knownServiceIds` is a Set of every service id. */
export function validateDeclare(body, knownServiceIds) {
  const { title, severity, serviceIds, description } = body ?? {};
  const fields = {};
  const cleanTitle = trimmedString(title);
  const cleanDescription = trimmedString(description);

  collect(fields, 'title', textError(cleanTitle, 'Title', TITLE_MAX_LENGTH));
  if (!SEVERITIES.includes(severity)) fields.severity = 'Choose a severity';

  let ids = [];
  if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
    fields.serviceIds = 'Select at least one service';
  } else {
    ids = [...new Set(serviceIds.map(parseId))];
    if (ids.some((id) => id === null || !knownServiceIds.has(id))) {
      fields.serviceIds = 'Unknown service';
    }
  }

  collect(
    fields,
    'description',
    textError(cleanDescription, 'Description', DESCRIPTION_MAX_LENGTH),
  );

  throwIfErrors(fields);
  return { title: cleanTitle, severity, serviceIds: ids, description: cleanDescription };
}

/** Optional `status` / `severity` list filters; empty string means "all". */
export function validateListFilters(query) {
  const status = query.status || null;
  const severity = query.severity || null;
  if ((status && !STATUSES.includes(status)) || (severity && !SEVERITIES.includes(severity))) {
    throw new HttpError(400, 'Invalid filter');
  }
  return { status, severity };
}

export function validateIncidentPatch(body) {
  const { status, severity } = body ?? {};
  if (status === undefined && severity === undefined) {
    throw new HttpError(400, 'Nothing to change');
  }
  const fields = {};
  if (status !== undefined && !STATUSES.includes(status)) fields.status = 'Choose a status';
  if (severity !== undefined && !SEVERITIES.includes(severity))
    fields.severity = 'Choose a severity';
  throwIfErrors(fields);
  return { status, severity };
}

/**
 * Validates a user to assign (IC, responder, action owner). `findUser(id)` returns the user or
 * undefined. Returns the user, or null when `allowNull` and the value is null.
 */
export function validateAssignee(value, findUser, { field = 'userId', allowNull = false } = {}) {
  if (value === null && allowNull) return null;
  const id = parseId(value);
  const user = id === null ? undefined : findUser(id);
  if (!user) throw new ValidationError({ [field]: 'Unknown user' });
  if (user.role === 'STAKEHOLDER') {
    throw new ValidationError({ [field]: 'Stakeholders cannot be assigned' });
  }
  return user;
}

export function validateNote(body) {
  const text = trimmedString(body?.text);
  const fields = {};
  collect(fields, 'text', textError(text, 'Note', TEXT_MAX_LENGTH));
  throwIfErrors(fields);
  return { text };
}

export function validateUpdate(body) {
  const text = trimmedString(body?.text);
  const { visibility } = body ?? {};
  const fields = {};
  collect(fields, 'text', textError(text, 'Update', TEXT_MAX_LENGTH));
  if (!VISIBILITIES.includes(visibility)) fields.visibility = 'Choose who can see this update';
  throwIfErrors(fields);
  return { text, visibility };
}

/** Field checks for a new action item; the owner is checked separately via validateAssignee. */
export function validateAction(body) {
  const description = trimmedString(body?.description);
  const { type } = body ?? {};
  const fields = {};
  collect(fields, 'description', textError(description, 'Description', ACTION_MAX_LENGTH));
  if (!ACTION_TYPES.includes(type)) fields.type = 'Choose a type';
  throwIfErrors(fields);
  return { description, type };
}

export function validateActionStatus(body) {
  const { status } = body ?? {};
  if (!ACTION_STATUSES.includes(status)) throw new ValidationError({ status: 'Choose a status' });
  return { status };
}

export const POSTMORTEM_SECTIONS = ['impact', 'rootCause', 'wentWell', 'toImprove'];

/** Sections may be empty (drafts allowed) but must be strings within the length limit. */
export function validatePostmortem(body) {
  const fields = {};
  const sections = {};
  for (const name of POSTMORTEM_SECTIONS) {
    const value = body?.[name];
    if (typeof value !== 'string') fields[name] = 'Must be text';
    else if (value.length > SECTION_MAX_LENGTH)
      fields[name] = `Must be ${SECTION_MAX_LENGTH} characters or fewer`;
    else sections[name] = value;
  }
  throwIfErrors(fields);
  return sections;
}
