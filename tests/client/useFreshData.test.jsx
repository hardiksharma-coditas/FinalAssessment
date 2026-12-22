import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { useFreshData } from '../../client/src/hooks/useFreshData.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** A loader whose calls each return a promise the test resolves by hand. */
function controlledLoader() {
  const pending = [];
  const loader = vi.fn(
    () =>
      new Promise((resolve) => {
        pending.push(resolve);
      }),
  );
  return { loader, resolve: (i, value) => pending[i](value) };
}

describe('useFreshData (SPEC-008)', () => {
  it('REQ-F-019: loads once on mount and again when deps change', async () => {
    const loader = vi.fn(async () => 'data');
    const { result, rerender } = renderHook(({ dep }) => useFreshData(loader, [dep]), {
      initialProps: { dep: 1 },
    });
    await waitFor(() => expect(result.current.data).toBe('data'));
    expect(loader).toHaveBeenCalledTimes(1);

    rerender({ dep: 2 });

    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
  });

  it('REQ-F-019: refetches on window focus; focus + visibilitychange together → one call', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const loader = vi.fn(async () => 'data');
    renderHook(() => useFreshData(loader, []));
    expect(loader).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 10_000);
    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('REQ-F-019: does not fetch while hidden; fetches when the tab becomes visible', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const loader = vi.fn(async () => 'data');
    renderHook(() => useFreshData(loader, []));
    vi.setSystemTime(Date.now() + 10_000);
    const visibility = vi.spyOn(document, 'visibilityState', 'get');

    visibility.mockReturnValue('hidden');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(loader).toHaveBeenCalledTimes(1);

    visibility.mockReturnValue('visible');
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    expect(loader).toHaveBeenCalledTimes(2);
    visibility.mockRestore();
  });

  it('REQ-F-019: no polling — advancing 60 s of fake time triggers no calls', () => {
    vi.useFakeTimers();
    const loader = vi.fn(async () => 'data');
    renderHook(() => useFreshData(loader, []));

    act(() => vi.advanceTimersByTime(60_000));

    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('REQ-F-019: setData updates data without calling the loader', async () => {
    const loader = vi.fn(async () => 'server');
    const { result } = renderHook(() => useFreshData(loader, []));
    await waitFor(() => expect(result.current.data).toBe('server'));

    act(() => result.current.setData('from mutation'));

    expect(result.current.data).toBe('from mutation');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('REQ-F-019: a stale response that resolves later is ignored', async () => {
    const { loader, resolve } = controlledLoader();
    const { result, rerender } = renderHook(({ dep }) => useFreshData(loader, [dep]), {
      initialProps: { dep: 1 },
    });
    rerender({ dep: 2 });

    await act(async () => resolve(1, 'new'));
    await act(async () => resolve(0, 'old'));

    expect(result.current.data).toBe('new');
  });

  it('keeps the last data and reports the error when a refetch fails', async () => {
    let fail = false;
    const loader = vi.fn(async () => {
      if (fail) throw new Error('offline');
      return 'data';
    });
    const { result } = renderHook(() => useFreshData(loader, []));
    await waitFor(() => expect(result.current.data).toBe('data'));

    fail = true;
    await act(async () => result.current.reload());

    expect(result.current.data).toBe('data');
    expect(result.current.error.message).toBe('offline');
  });
});
