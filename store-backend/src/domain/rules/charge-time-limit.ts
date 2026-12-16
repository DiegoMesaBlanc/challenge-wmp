const SEND_LIMIT_MS = 8000;
// The function is stopped at 20 seconds; the last two are left to answer.
const REQUEST_BUDGET_MS = 18_000;

export const chargeTimeLimit = (startedAt: Date, now: Date): number =>
  Math.min(
    SEND_LIMIT_MS,
    REQUEST_BUDGET_MS - (now.getTime() - startedAt.getTime()),
  );
