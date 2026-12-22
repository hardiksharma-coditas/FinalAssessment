import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App, { ROUTER_FUTURE } from '../../client/src/App.jsx';
import { storeUser } from '../../client/src/session.js';

export const EDITOR = { id: 2, name: 'Marco Rossi', role: 'RESPONDER' };
export const STAKEHOLDER = { id: 9, name: 'Vic', role: 'STAKEHOLDER' };

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

/**
 * Stubs `fetch`. `handlers` maps "METHOD /api/path" to `[status, body]` or to
 * `(requestInit) => [status, body]`. Unknown requests get a 404.
 */
export function mockFetch(handlers) {
  const fetchMock = vi.fn(async (url, init = {}) => {
    const handler = handlers[`${init.method ?? 'GET'} ${url}`];
    if (!handler) return jsonResponse(404, { error: 'Not found' });
    const [status, body] = typeof handler === 'function' ? handler(init) : handler;
    return jsonResponse(status, body);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** Renders the whole app at `path`, optionally signed in as `user`. */
export function renderApp(path, { user } = {}) {
  if (user) storeUser(user);
  return render(
    <MemoryRouter initialEntries={[path]} future={ROUTER_FUTURE}>
      <App />
    </MemoryRouter>,
  );
}

export function incidentDetail(overrides = {}) {
  return {
    id: 1,
    title: 'Checkout errors spiking',
    description: 'Elevated 5xx rate',
    severity: 'SEV2',
    status: 'IDENTIFIED',
    services: [{ id: 1, name: 'Checkout API' }],
    ic: { id: 1, name: 'Priya Shah' },
    responders: [{ id: 2, name: 'Marco Rossi', role: 'RESPONDER' }],
    declaredBy: { id: 2, name: 'Marco Rossi' },
    declaredAt: '2026-12-22T10:00:00.000Z',
    resolvedAt: null,
    timeToResolveMs: null,
    timeline: [
      {
        id: 1,
        kind: 'declared',
        actor: { id: 2, name: 'Marco Rossi' },
        message: 'Marco Rossi declared SEV2 incident: Checkout errors spiking',
        visibility: null,
        createdAt: '2026-12-22T10:00:00.000Z',
      },
    ],
    actions: [],
    hasPostmortem: false,
    permissions: { canEdit: true, canPostUpdate: true, canJoin: false },
    ...overrides,
  };
}

export const USERS = [
  { id: 2, name: 'Marco Rossi', role: 'RESPONDER' },
  { id: 1, name: 'Priya Shah', role: 'IC' },
  { id: 9, name: 'Vic', role: 'STAKEHOLDER' },
];
