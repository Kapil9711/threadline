import { useEffect, useState } from 'react';

const listeners = new Set<(nowMs: number) => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function startSharedClock() {
  if (timer) return;
  timer = setInterval(() => {
    const now = Date.now();
    for (const listener of listeners) {
      listener(now);
    }
  }, 1000);
}

function stopSharedClock() {
  if (listeners.size > 0 || !timer) return;
  clearInterval(timer);
  timer = null;
}

/**
 * Subscribes to a single shared 1-second clock so multiple order cards tick in sync.
 */
export function useSecondClock(enabled = true) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNowMs(Date.now());
    listeners.add(setNowMs);
    startSharedClock();
    return () => {
      listeners.delete(setNowMs);
      stopSharedClock();
    };
  }, [enabled]);

  return nowMs;
}
