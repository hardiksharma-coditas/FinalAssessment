import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SeverityBadge, StatusBadge } from '../../client/src/components/Badges.jsx';
import { EDITOR, incidentDetail, mockFetch, renderApp, STAKEHOLDER, USERS } from './helpers.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const LIST_ROW = {
  id: 1,
  title: 'Checkout errors spiking',
  severity: 'SEV2',
  status: 'RESOLVED',
  services: [
    { id: 1, name: 'Checkout API' },
    { id: 6, name: 'Orders DB' },
  ],
  ic: null,
  declaredAt: '2026-12-22T10:00:00.000Z',
  resolvedAt: '2026-12-22T11:30:00.000Z',
  timeToResolveMs: 5_400_000,
};

describe('badges', () => {
  it('REQ-NF-007: severity and status badges show text labels', () => {
    render(
      <>
        <SeverityBadge severity="SEV1" />
        <StatusBadge status="INVESTIGATING" />
      </>,
    );
    expect(screen.getByText('SEV1')).toBeTruthy();
    expect(screen.getByText('Investigating')).toBeTruthy();
  });
});

describe('IncidentListPage', () => {
  it('REQ-F-005: shows every column, "Unassigned" IC and time to resolve', async () => {
    mockFetch({ 'GET /api/incidents': [200, [LIST_ROW]] });
    renderApp('/incidents', { user: EDITOR });

    const row = (await screen.findByRole('link', { name: 'Checkout errors spiking' })).closest(
      'tr',
    );
    const cells = within(row);
    expect(cells.getByText('SEV2')).toBeTruthy();
    expect(cells.getByText('Resolved')).toBeTruthy();
    expect(cells.getByText('Checkout API, Orders DB')).toBeTruthy();
    expect(cells.getByText('Unassigned')).toBeTruthy();
    expect(cells.getByText('1h 30m')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Declare incident' })).toBeTruthy();
  });

  it('REQ-F-017: Stakeholder does not see "Declare incident"', async () => {
    mockFetch({ 'GET /api/incidents': [200, [LIST_ROW]] });
    renderApp('/incidents', { user: STAKEHOLDER });

    await screen.findByText('Checkout errors spiking');
    expect(screen.queryByRole('link', { name: 'Declare incident' })).toBeNull();
  });

  it('REQ-F-020: changing a filter refetches with the query string; empty result message', async () => {
    const fetchMock = mockFetch({
      'GET /api/incidents': [200, [LIST_ROW]],
      'GET /api/incidents?severity=SEV1': [200, []],
    });
    renderApp('/incidents', { user: EDITOR });
    await screen.findByText('Checkout errors spiking');

    fireEvent.change(screen.getByLabelText('Severity'), { target: { value: 'SEV1' } });

    expect(await screen.findByText('No incidents match these filters')).toBeTruthy();
    expect(fetchMock.mock.calls.map((c) => c[0])).toContain('/api/incidents?severity=SEV1');
  });
});

describe('DeclareIncidentPage', () => {
  it('REQ-F-004: shows field errors and keeps the entered values', async () => {
    mockFetch({
      'GET /api/services': [200, [{ id: 1, name: 'Checkout API', team: 'Payments' }]],
      'POST /api/incidents': [
        400,
        { error: 'Fix', fields: { serviceIds: 'Select at least one service' } },
      ],
    });
    renderApp('/incidents/new', { user: EDITOR });
    await screen.findByText('Checkout API');

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'DB down' } });
    fireEvent.click(screen.getByRole('button', { name: 'Declare incident' }));

    expect(await screen.findByText('Select at least one service')).toBeTruthy();
    expect(screen.getByLabelText('Title').value).toBe('DB down');
    expect(screen.getByLabelText('Severity').value).toBe('SEV3');
  });

  it('REQ-F-004: successful declare navigates to the new incident', async () => {
    mockFetch({
      'GET /api/services': [200, [{ id: 1, name: 'Checkout API', team: 'Payments' }]],
      'POST /api/incidents': (init) => {
        expect(JSON.parse(init.body)).toMatchObject({ title: 'DB down', serviceIds: [1] });
        return [201, { incident: incidentDetail({ id: 7, title: 'DB down' }) }];
      },
      'GET /api/incidents/7': [200, incidentDetail({ id: 7, title: 'DB down' })],
      'GET /api/users': [200, USERS],
    });
    renderApp('/incidents/new', { user: EDITOR });
    await screen.findByText('Checkout API');

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'DB down' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Declare incident' }));

    expect(await screen.findByRole('heading', { name: 'DB down' })).toBeTruthy();
  });
});

describe('IncidentPage', () => {
  it('REQ-F-006 / REQ-F-019: editor changes status; page shows the returned incident', async () => {
    mockFetch({
      'GET /api/incidents/1': [200, incidentDetail()],
      'GET /api/users': [200, USERS],
      'PATCH /api/incidents/1': (init) => {
        expect(JSON.parse(init.body)).toEqual({ status: 'MONITORING' });
        return [
          200,
          incidentDetail({
            status: 'MONITORING',
            timeline: [
              ...incidentDetail().timeline,
              {
                id: 2,
                kind: 'status_changed',
                actor: { id: 2, name: 'Marco Rossi' },
                message: 'Marco Rossi changed status Identified → Monitoring',
                visibility: null,
                createdAt: '2026-12-22T10:05:00.000Z',
              },
            ],
          }),
        ];
      },
    });
    renderApp('/incidents/1', { user: EDITOR });
    await screen.findByRole('heading', { name: 'Checkout errors spiking' });

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'MONITORING' } });

    expect(
      await screen.findByText('Marco Rossi changed status Identified → Monitoring'),
    ).toBeTruthy();
  });

  it('REQ-F-017: read-only viewer sees no inputs or edit buttons', async () => {
    mockFetch({
      'GET /api/incidents/1': [
        200,
        incidentDetail({ permissions: { canEdit: false, canPostUpdate: false, canJoin: false } }),
      ],
      'GET /api/users': [200, USERS],
    });
    renderApp('/incidents/1', { user: STAKEHOLDER });
    const article = (
      await screen.findByRole('heading', { name: 'Checkout errors spiking' })
    ).closest('article');

    expect(within(article).queryAllByRole('combobox')).toHaveLength(0);
    expect(within(article).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(article).queryAllByRole('button')).toHaveLength(0);
    expect(within(article).getByText('Priya Shah')).toBeTruthy();
  });

  it('REQ-F-018: unassigned user sees "Join as responder"; joining shows edit controls', async () => {
    mockFetch({
      'GET /api/incidents/1': [
        200,
        incidentDetail({ permissions: { canEdit: false, canPostUpdate: false, canJoin: true } }),
      ],
      'GET /api/users': [200, USERS],
      'POST /api/incidents/1/join': [200, incidentDetail()],
    });
    renderApp('/incidents/1', { user: { id: 3, name: 'Lena Kim', role: 'RESPONDER' } });

    fireEvent.click(await screen.findByRole('button', { name: 'Join as responder' }));

    expect(await screen.findByRole('button', { name: 'Add note' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Join as responder' })).toBeNull();
  });

  it('REQ-F-011: Comms Lead sees the update form but no other edit controls', async () => {
    mockFetch({
      'GET /api/incidents/1': [
        200,
        incidentDetail({ permissions: { canEdit: false, canPostUpdate: true, canJoin: true } }),
      ],
      'GET /api/users': [200, USERS],
    });
    renderApp('/incidents/1', { user: { id: 4, name: 'Sam Patel', role: 'COMMS' } });

    expect(await screen.findByRole('button', { name: 'Post update' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add note' })).toBeNull();
    expect(screen.queryByLabelText('Incident commander')).toBeNull();
  });

  it('REQ-F-014: editor marks an action done', async () => {
    const action = {
      id: 5,
      description: 'Roll back',
      owner: { id: 2, name: 'Marco Rossi' },
      type: 'MITIGATION',
      status: 'OPEN',
      createdAt: '2026-12-22T10:00:00.000Z',
    };
    mockFetch({
      'GET /api/incidents/1': [200, incidentDetail({ actions: [action] })],
      'GET /api/users': [200, USERS],
      'PATCH /api/incidents/1/actions/5': [
        200,
        incidentDetail({ actions: [{ ...action, status: 'DONE' }] }),
      ],
    });
    renderApp('/incidents/1', { user: EDITOR });

    fireEvent.click(await screen.findByRole('button', { name: 'Mark done' }));

    expect(await screen.findByRole('button', { name: 'Reopen' })).toBeTruthy();
  });

  it('REQ-F-015: "Create postmortem" only when resolved and no postmortem exists', async () => {
    mockFetch({
      'GET /api/incidents/1': [200, incidentDetail()],
      'GET /api/incidents/2': [
        200,
        incidentDetail({ id: 2, title: 'Resolved one', status: 'RESOLVED' }),
      ],
      'GET /api/users': [200, USERS],
    });
    renderApp('/incidents/1', { user: EDITOR });
    await screen.findByRole('heading', { name: 'Checkout errors spiking' });
    expect(screen.queryByRole('button', { name: 'Create postmortem' })).toBeNull();
    cleanup();

    renderApp('/incidents/2', { user: EDITOR });
    expect(await screen.findByRole('button', { name: 'Create postmortem' })).toBeTruthy();
  });

  it('unknown incident shows "Incident not found"', async () => {
    mockFetch({ 'GET /api/users': [200, USERS] });
    renderApp('/incidents/99', { user: EDITOR });
    expect(await screen.findByRole('heading', { name: 'Incident not found' })).toBeTruthy();
  });
});

describe('status pages', () => {
  it('REQ-F-012: StatusPage works without login and renders no buttons or inputs', async () => {
    mockFetch({
      'GET /api/status/1': [
        200,
        {
          id: 1,
          title: 'Checkout errors spiking',
          severity: 'SEV2',
          status: 'IDENTIFIED',
          services: [{ id: 1, name: 'Checkout API' }],
          declaredAt: '2026-12-22T10:00:00.000Z',
          resolvedAt: null,
          updates: [
            { text: 'Newest update', createdAt: '2026-12-22T10:30:00.000Z' },
            { text: 'First update', createdAt: '2026-12-22T10:10:00.000Z' },
          ],
        },
      ],
    });
    renderApp('/status/1');
    const article = (
      await screen.findByRole('heading', { name: 'Checkout errors spiking' })
    ).closest('article');

    expect(within(article).queryAllByRole('button')).toHaveLength(0);
    expect(within(article).queryAllByRole('textbox')).toHaveLength(0);
    expect(within(article).queryAllByRole('combobox')).toHaveLength(0);
    const items = within(article)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(items[0]).toContain('Newest update');
    expect(items[1]).toContain('First update');
  });

  it('REQ-F-012: unknown incident → "Incident not found"', async () => {
    mockFetch({});
    renderApp('/status/99');
    expect(await screen.findByRole('heading', { name: 'Incident not found' })).toBeTruthy();
  });

  it('REQ-F-013: overview with no active incidents shows the all-clear message', async () => {
    mockFetch({ 'GET /api/status': [200, []] });
    renderApp('/status');
    expect(await screen.findByText('All systems operational — no active incidents')).toBeTruthy();
  });

  it('REQ-F-013: overview shows latest update or "No updates yet"', async () => {
    mockFetch({
      'GET /api/status': [
        200,
        [
          {
            id: 1,
            title: 'A',
            severity: 'SEV1',
            status: 'INVESTIGATING',
            latestUpdate: { text: 'Working on it', createdAt: '2026-12-22T10:00:00.000Z' },
          },
          { id: 2, title: 'B', severity: 'SEV3', status: 'MONITORING', latestUpdate: null },
        ],
      ],
    });
    renderApp('/status');
    expect(await screen.findByText(/Working on it/)).toBeTruthy();
    expect(screen.getByText('No updates yet')).toBeTruthy();
  });
});

describe('PostmortemPage', () => {
  const postmortem = (overrides = {}) => ({
    incidentId: 2,
    summary: { title: 'Search latency degraded', description: 'p95 above 3 s' },
    severity: 'SEV3',
    services: [{ id: 3, name: 'Search' }],
    startedAt: '2026-12-22T10:00:00.000Z',
    resolvedAt: '2026-12-22T11:30:00.000Z',
    durationMs: 5_400_000,
    timeline: incidentDetail().timeline,
    actions: [],
    sections: { impact: 'Slow search', rootCause: '', wentWell: '', toImprove: '' },
    createdBy: { id: 2, name: 'Marco Rossi' },
    createdAt: '2026-12-22T12:00:00.000Z',
    updatedAt: '2026-12-22T12:00:00.000Z',
    permissions: { canEdit: true },
    ...overrides,
  });

  it('REQ-F-015 / REQ-F-016: shows pre-fill and saves edited sections', async () => {
    mockFetch({
      'GET /api/incidents/2/postmortem': [200, postmortem()],
      'PUT /api/incidents/2/postmortem': (init) => {
        const body = JSON.parse(init.body);
        expect(body).toEqual({
          impact: 'Slow search',
          rootCause: 'Bad index',
          wentWell: '',
          toImprove: '',
        });
        return [200, postmortem({ sections: body, updatedAt: '2026-12-22T12:05:00.000Z' })];
      },
    });
    renderApp('/incidents/2/postmortem', { user: EDITOR });

    expect(await screen.findByText('1h 30m')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Root cause'), { target: { value: 'Bad index' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/^Saved /)).toBeTruthy();
    expect(screen.getByLabelText('Root cause').value).toBe('Bad index');
  });

  it('REQ-F-016: non-editors see sections as plain text, without Save', async () => {
    mockFetch({
      'GET /api/incidents/2/postmortem': [200, postmortem({ permissions: { canEdit: false } })],
    });
    renderApp('/incidents/2/postmortem', { user: STAKEHOLDER });

    expect(await screen.findByText('Slow search')).toBeTruthy();
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('reopened incident shows "Not resolved (reopened)" and duration "—"', async () => {
    mockFetch({
      'GET /api/incidents/2/postmortem': [200, postmortem({ resolvedAt: null, durationMs: null })],
    });
    renderApp('/incidents/2/postmortem', { user: EDITOR });
    expect(await screen.findByText('Not resolved (reopened)')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('—')).toBeTruthy());
  });
});
