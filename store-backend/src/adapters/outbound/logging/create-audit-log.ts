import type { AuditLog } from '../../../domain/ports/audit-log.js';
import type { AuditLogger } from './audit-logger.types.js';

const failureName = (failure: unknown): string =>
  failure instanceof Error ? failure.name : 'UnknownError';

// The trail never changes the outcome of a request: a failing logger is
// swallowed here, once, and reported by its error name alone.
const safely = (logger: AuditLogger, write: () => void): void => {
  try {
    write();
  } catch (failure) {
    try {
      logger.error({ event: 'audit_failed', failure: failureName(failure) });
    } catch {
      // The logger itself is down, so there is nowhere left to report to.
    }
  }
};

// Every field is named on purpose: an input that gains a field later cannot
// carry it into the log.
export const createAuditLog = (logger: AuditLogger): AuditLog => ({
  paymentMismatch: ({ transactionId, chargeId }) =>
    safely(logger, () =>
      logger.warn({ event: 'payment_mismatch', transactionId, chargeId }),
    ),
  transition: ({ transactionId, from, to, reason }) =>
    safely(logger, () =>
      logger.log({ event: 'transition', transactionId, from, to, reason }),
    ),
  rateLimited: ({ route }) =>
    safely(logger, () => logger.warn({ event: 'rate_limited', route })),
});
