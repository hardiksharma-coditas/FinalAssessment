import { clearStoredUser, getStoredUser } from './session.js';

/** An API failure: `status` (0 = network), message safe to show, optional per-field messages. */
export class ApiError extends Error {
  constructor(status, message, fields = null) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let onUnauthorized = () => {};

/** App registers what to do on 401 (clear session state and go to /login). */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

async function request(method, path, body) {
  const headers = {};
  const user = getStoredUser();
  if (user) headers['X-User-Id'] = String(user.id);
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) {
      clearStoredUser();
      onUnauthorized();
    }
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.fields);
  }
  return data;
}

const query = (params) => {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return search ? `?${search}` : '';
};

const incident = (id) => `/incidents/${id}`;

export const api = {
  login: (name, role) => request('POST', '/session', { name, role }).then((r) => r.user),
  listUsers: () => request('GET', '/users'),
  listServices: () => request('GET', '/services'),

  listIncidents: (filters = {}) => request('GET', `/incidents${query(filters)}`),
  getIncident: (id) => request('GET', incident(id)),
  declareIncident: (input) => request('POST', '/incidents', input).then((r) => r.incident),
  updateIncident: (id, change) => request('PATCH', incident(id), change),
  setIc: (id, userId) => request('PUT', `${incident(id)}/ic`, { userId }),
  addResponder: (id, userId) => request('POST', `${incident(id)}/responders`, { userId }),
  removeResponder: (id, userId) => request('DELETE', `${incident(id)}/responders/${userId}`),
  join: (id) => request('POST', `${incident(id)}/join`),
  addNote: (id, text) => request('POST', `${incident(id)}/notes`, { text }),
  postUpdate: (id, text, visibility) =>
    request('POST', `${incident(id)}/updates`, { text, visibility }),
  addAction: (id, action) => request('POST', `${incident(id)}/actions`, action),
  setActionStatus: (id, actionId, status) =>
    request('PATCH', `${incident(id)}/actions/${actionId}`, { status }),

  createPostmortem: (id) => request('POST', `${incident(id)}/postmortem`),
  getPostmortem: (id) => request('GET', `${incident(id)}/postmortem`),
  savePostmortem: (id, sections) => request('PUT', `${incident(id)}/postmortem`, sections),

  statusOverview: () => request('GET', '/status'),
  statusPage: (id) => request('GET', `/status/${id}`),
};
