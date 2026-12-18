export const API_TIMEOUT = {
  // The function answers within 20 seconds or the platform ends it, so the
  // client waits a little longer than that before it gives up.
  REQUEST_MS: 25_000,
} as const;
