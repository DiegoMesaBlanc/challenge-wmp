import type {
  RateDecision,
  RateLimiter,
  RateWindow,
} from './rate-limiter.types.js';

// Hard cap on the callers kept in memory, whatever the flood.
const MAX_TRACKED = 10_000;
// The sweep of ended windows reads every entry, so it runs at most this often.
const SWEEP_EVERY_MS = 1000;
const MS_PER_SECOND = 1000;

// A fixed window per key, kept in memory: each function instance counts alone.
export const createRateLimiter = (now: () => number): RateLimiter => {
  const windows = new Map<string, RateWindow>();
  let sweptAt = Number.NEGATIVE_INFINITY;

  const makeRoom = (at: number): void => {
    if (at - sweptAt >= SWEEP_EVERY_MS) {
      sweptAt = at;
      for (const [key, window] of windows) {
        if (window.resetsAt <= at) windows.delete(key);
      }
    }
    // Every window still runs: the oldest caller is the one let go.
    while (windows.size >= MAX_TRACKED) {
      const oldest = windows.keys().next().value;
      if (oldest === undefined) return;
      windows.delete(oldest);
    }
  };

  return {
    hit: (key, { ttl, limit }): RateDecision => {
      const at = now();
      const current = windows.get(key);

      if (current && current.resetsAt > at) {
        if (current.count >= limit) {
          const firstRefusal = !current.refused;
          current.refused = true;
          return {
            allowed: false,
            retryAfterSeconds: Math.ceil(
              (current.resetsAt - at) / MS_PER_SECOND,
            ),
            firstRefusal,
          };
        }
        current.count += 1;
        return { allowed: true };
      }

      if (!current) makeRoom(at);
      windows.set(key, { count: 1, resetsAt: at + ttl, refused: false });
      return { allowed: true };
    },
  };
};
