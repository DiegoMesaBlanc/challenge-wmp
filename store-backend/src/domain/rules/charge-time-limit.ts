import { TIME_BUDGET } from './time-budgets.js';

export const chargeTimeLimit = (startedAt: Date, now: Date): number =>
  Math.min(
    TIME_BUDGET.GATEWAY_SEND_MS,
    TIME_BUDGET.REQUEST_MS - (now.getTime() - startedAt.getTime()),
  );
