import { useEffect, useState } from 'react';

/** Subscribes via a `watch*` service function; returns null until the first snapshot. */
export function useWatch<T>(subscribe: (cb: (rows: T[]) => void, onError?: (e: Error) => void) => () => void, deps: unknown[] = []) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    return subscribe(
      (r) => {
        setRows(r);
        setError(null);
      },
      () => setError('Could not load. Check your connection.'),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { rows, error };
}
