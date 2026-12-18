export const CHECKOUT_SETTINGS = {
  // The status is asked for up to ten times, 2 seconds apart (about 30 requests
  // a minute, under the backend limit of 60), before the customer is told the
  // bank is still working and can check again.
  POLL_MAX_ATTEMPTS: 10,
  POLL_INTERVAL_MS: 2_000,
  // What the browser keeps of a purchase: ids only, nothing about the card.
  STORAGE_KEY: 'store.checkout.progress',
} as const;
