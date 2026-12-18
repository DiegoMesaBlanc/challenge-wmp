export interface RateLimit {
  readonly ttl: number;
  readonly limit: number;
}

export type RateDecision =
  | { readonly allowed: true }
  | {
      readonly allowed: false;
      readonly retryAfterSeconds: number;
      // True for the first refusal of a key in its window, so a flood of
      // refused calls is reported once.
      readonly firstRefusal: boolean;
    };

export interface RateLimiter {
  hit(key: string, limit: RateLimit): RateDecision;
}

export interface RateWindow {
  count: number;
  resetsAt: number;
  refused: boolean;
}
