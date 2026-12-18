import { TIME_BUDGET } from '../../domain/rules/time-budgets.js';

// What every AWS client of this application is allowed to spend: two attempts,
// each bounded on its own. The whole call has its own deadline (withDeadline).
export const AWS_ATTEMPT_LIMITS = {
  maxAttempts: 2,
  requestHandler: {
    connectionTimeout: TIME_BUDGET.ATTEMPT_CONNECT_MS,
    requestTimeout: TIME_BUDGET.ATTEMPT_REQUEST_MS,
    throwOnRequestTimeout: true,
  },
} as const;
