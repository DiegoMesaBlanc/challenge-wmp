export const CHECKOUT_SETTINGS = {
  // The status is asked for up to ten times, 1.5 seconds apart, before the
  // customer is told the bank is still working and can check again.
  POLL_MAX_ATTEMPTS: 10,
  POLL_INTERVAL_MS: 1_500,
  // Only the id of the transaction is kept, never anything about the card.
  STORAGE_KEY: 'store.checkout.transaction-id',
} as const;

export const CHECKOUT_ERROR = {
  STILL_PROCESSING: 'PAYMENT_STILL_PROCESSING',
} as const;
