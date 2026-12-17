const MINUTE_IN_MS = 60_000;

// Per caller address. A function instance keeps its own count.
export const READ_LIMIT = { ttl: MINUTE_IN_MS, limit: 60 } as const;
// Creating an order or sending a payment is the costly, abusable part.
export const WRITE_LIMIT = { ttl: MINUTE_IN_MS, limit: 10 } as const;
