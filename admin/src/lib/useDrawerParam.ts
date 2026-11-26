import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Drawer selection kept in the URL (`?id=`) so notifications/search can deep-link to it. */
export function useDrawerParam(param = 'id') {
  const [params, setParams] = useSearchParams();
  const id = params.get(param);
  const open = useCallback(
    (value: string) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set(param, value);
        return next;
      }),
    [param, setParams],
  );
  const close = useCallback(
    () =>
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete(param);
        return next;
      }),
    [param, setParams],
  );
  return { id, open, close };
}
