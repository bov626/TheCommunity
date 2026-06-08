import { useEffect, useRef, useState } from "react";

/** Minimum session / post-login loader display (ms). Keep in sync with LoadingScreen. */
export const SESSION_LOADING_MIN_MS = 1500;

/** Member applications page — hold loader until apps + daily stats are ready together. */
export const APPLICATIONS_PAGE_MIN_MS = 1500;

/** Keep `true` for at least `minMs` after `loading` becomes true (avoids flash). */
export function useMinimumLoading(
  loading: boolean,
  minMs = SESSION_LOADING_MIN_MS,
): boolean {
  const [visible, setVisible] = useState(loading);
  const activeSince = useRef<number | null>(loading ? Date.now() : null);

  useEffect(() => {
    if (loading) {
      if (activeSince.current === null) {
        activeSince.current = Date.now();
      }
      setVisible(true);
      return;
    }

    if (activeSince.current === null) {
      setVisible(false);
      return;
    }

    const elapsed = Date.now() - activeSince.current;
    const remaining = Math.max(0, minMs - elapsed);
    const timer = setTimeout(() => {
      activeSince.current = null;
      setVisible(false);
    }, remaining);

    return () => clearTimeout(timer);
  }, [loading, minMs]);

  return visible;
}
