export interface RateLimit {
  readonly ttl: number;
  readonly limit: number;
}

export type RateDecision =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterSeconds: number };

export interface RateLimiter {
  hit(key: string, limit: RateLimit): RateDecision;
}

export interface RateWindow {
  count: number;
  resetsAt: number;
}
