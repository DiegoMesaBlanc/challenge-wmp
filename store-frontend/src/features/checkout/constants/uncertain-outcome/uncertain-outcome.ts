import { API_ERROR } from '../../../../shared/api/api-error/api-error-codes';

// Failures of the pay call that do not say whether the bank charged the card:
// the request may have been served even though the answer never arrived.
export const UNCERTAIN_OUTCOME_CODES: ReadonlySet<string> = new Set([
  API_ERROR.TIMEOUT,
  API_ERROR.NETWORK,
  API_ERROR.INVALID_RESPONSE,
]);
