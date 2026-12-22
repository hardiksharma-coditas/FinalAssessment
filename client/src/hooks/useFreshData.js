import { useCallback, useEffect, useRef, useState } from 'react';

// Two refetch triggers within this window (e.g. `focus` + `visibilitychange`) cause one fetch.
const DEDUPE_MS = 500;

/**
 * Loads data on mount and whenever `deps` change, and again when the tab regains focus or
 * becomes visible (SPEC-008). No timers or polling. Only the latest request's result is applied,
 * and existing data stays on screen while refetching.
 */
export function useFreshData(loader, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const loaderRef = useRef(loader);
  const latestRequest = useRef(0);
  const lastStarted = useRef(-Infinity);

  useEffect(() => {
    loaderRef.current = loader;
  });

  const reload = useCallback(() => {
    const requestId = ++latestRequest.current;
    lastStarted.current = Date.now();
    setState((s) => ({ ...s, loading: true }));
    loaderRef.current().then(
      (data) => {
        if (requestId === latestRequest.current) setState({ data, error: null, loading: false });
      },
      (error) => {
        if (requestId === latestRequest.current) setState((s) => ({ ...s, error, loading: false }));
      },
    );
  }, []);

  /** Makes any request still in flight stale, so its result is dropped. */
  const invalidate = useCallback(() => {
    latestRequest.current++;
  }, []);

  /** Replace data with a mutation's response; any request still in flight is ignored. */
  const setData = useCallback(
    (data) => {
      invalidate();
      setState({ data, error: null, loading: false });
    },
    [invalidate],
  );

  useEffect(() => {
    reload();
    // Bumping the id on cleanup drops responses that arrive after unmount or a deps change.
    return invalidate;
    // `deps` is the caller's dependency list, as with useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    const refetch = () => {
      if (Date.now() - lastStarted.current < DEDUPE_MS) return;
      reload();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refetch();
    };
    window.addEventListener('focus', refetch);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refetch);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reload]);

  return { ...state, setData, reload };
}
