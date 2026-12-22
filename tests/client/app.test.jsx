import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { getStoredUser } from '../../client/src/session.js';
import { EDITOR, mockFetch, renderApp } from './helpers.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('session & shell (SPEC-002)', () => {
  it('REQ-F-001: a visitor without a stored user is sent to the login page', async () => {
    mockFetch({});
    renderApp('/incidents');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Incident Manager' })).toBeTruthy();
  });

  it('REQ-F-001: login shows field errors from the server and stays on the login page', async () => {
    mockFetch({
      'POST /api/session': [400, { error: 'Fix fields', fields: { name: 'Name is required' } }],
    });
    renderApp('/login');

    fireEvent.click(screen.getByRole('radio', { name: 'Responder' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Name is required')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeTruthy();
    expect(getStoredUser()).toBeNull();
  });

  it('REQ-F-001: successful login stores the user and shows name · role in the header', async () => {
    mockFetch({
      'POST /api/session': (init) => {
        expect(JSON.parse(init.body)).toEqual({ name: 'Marco Rossi', role: 'RESPONDER' });
        return [200, { user: EDITOR }];
      },
      'GET /api/incidents': [200, []],
    });
    renderApp('/login');

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Marco Rossi' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Responder' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Marco Rossi · Responder')).toBeTruthy();
    expect(getStoredUser()).toEqual(EDITOR);
    expect(await screen.findByText('No incidents yet')).toBeTruthy();
  });

  it('REQ-F-002: logout clears the stored user and shows the login page', async () => {
    mockFetch({ 'GET /api/incidents': [200, []] });
    renderApp('/incidents', { user: EDITOR });
    await screen.findByText('No incidents yet');

    fireEvent.click(screen.getByRole('button', { name: 'Log out / switch role' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
    expect(getStoredUser()).toBeNull();
  });

  it('REQ-NF-005: a 401 from the API clears the stored user and redirects to login', async () => {
    mockFetch({ 'GET /api/incidents': [401, { error: 'Please log in' }] });
    renderApp('/incidents', { user: EDITOR });

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeTruthy();
    await waitFor(() => expect(getStoredUser()).toBeNull());
  });

  it('sends X-User-Id with API requests', async () => {
    const fetchMock = mockFetch({ 'GET /api/incidents': [200, []] });
    renderApp('/incidents', { user: EDITOR });
    await screen.findByText('No incidents yet');

    expect(fetchMock.mock.calls[0][1].headers['X-User-Id']).toBe('2');
  });
});
