import type { DomainError } from '../../domain/errors/domain-error.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';
import type { AuditLog } from '../../domain/ports/audit-log.js';
import type { AuditTransition } from '../../domain/ports/audit-transition.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import {
  APPROVE_RESULT,
  CLAIM_RESULT,
  CREATE_RESULT,
  RELEASE_RESULT,
  RESERVE_RESULT,
} from '../../domain/ports/ledger-results.js';
import { TRANSITION_REASON } from '../../domain/ports/transition-reasons.js';
import type { Result } from '../../domain/result/result.types.js';

// Records a write only once the ledger confirmed it applied. A write that was
// refused, replayed or reported as failed leaves no entry, and the result is
// always the one the ledger gave.
const audited = async <Written extends string>(
  auditLog: Pick<AuditLog, 'transition'>,
  write: Promise<Result<Written, DomainError>>,
  applied: Written,
  entry: () => AuditTransition,
): Promise<Result<Written, DomainError>> => {
  const result = await write;
  if (result.ok && result.value === applied) auditLog.transition(entry());
  return result;
};

// The attach of a gateway id changes no status and repeats on every poll, so
// it passes through without an entry.
export const auditedCheckoutLedger = (
  ledger: CheckoutLedger,
  auditLog: Pick<AuditLog, 'transition'>,
): CheckoutLedger => ({
  createPending: (input) =>
    audited(
      auditLog,
      ledger.createPending(input),
      CREATE_RESULT.CREATED,
      () => ({
        transactionId: input.transaction.id,
        from: null,
        to: TRANSACTION_STATUS.PENDING,
        reason: TRANSITION_REASON.CREATED,
      }),
    ),

  reserve: (input) =>
    audited(auditLog, ledger.reserve(input), RESERVE_RESULT.RESERVED, () => ({
      transactionId: input.transactionId,
      from: TRANSACTION_STATUS.PENDING,
      to: TRANSACTION_STATUS.PROCESSING,
      reason: TRANSITION_REASON.STOCK_RESERVED,
    })),

  claim: (input) =>
    audited(auditLog, ledger.claim(input), CLAIM_RESULT.CLAIMED, () => ({
      transactionId: input.transactionId,
      from: TRANSACTION_STATUS.PROCESSING,
      to: TRANSACTION_STATUS.PROCESSING,
      reason: TRANSITION_REASON.SUBMISSION_CLAIMED,
    })),

  attachGatewayTransaction: (input) => ledger.attachGatewayTransaction(input),

  release: (input) =>
    audited(auditLog, ledger.release(input), RELEASE_RESULT.RELEASED, () => ({
      transactionId: input.transaction.id,
      from: TRANSACTION_STATUS.PROCESSING,
      to: input.status,
      reason: input.statusReason,
    })),

  approve: (input) =>
    audited(auditLog, ledger.approve(input), APPROVE_RESULT.APPROVED, () => ({
      transactionId: input.transaction.id,
      from: TRANSACTION_STATUS.PROCESSING,
      to: TRANSACTION_STATUS.APPROVED,
      reason: TRANSITION_REASON.APPROVED,
    })),
});
