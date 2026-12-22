import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import App from '../../client/src/App.jsx';

afterEach(cleanup);

describe('client shell', () => {
  it('REQ-NF-001: renders the app heading', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Incident Manager' })).toBeTruthy();
  });
});
