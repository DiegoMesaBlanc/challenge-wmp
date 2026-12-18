export const STOCK_LEVEL = {
  OK: 'ok',
  LOW: 'low',
  OUT: 'out',
} as const;

/** A product with this many units or fewer is shown as running low. */
export const LOW_STOCK_LIMIT = 3;
