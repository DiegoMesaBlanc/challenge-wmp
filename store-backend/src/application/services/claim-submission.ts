import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import { err, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { isFinalStatus } from '../../domain/rules/is-final-status.js';
import type {
  ClaimSubmissionDependencies,
  SubmissionClaim,
} from './claim-submission.types.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';
import { CLAIM_RESULT } from '../../domain/ports/ledger-results.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';

// Leaves room for the gateway call inside the function timeout.
const SUBMIT_BUDGET_MS = 8000;
const CLAIM_ATTEMPTS = 2;

const attemptClaim = async (
  dependencies: ClaimSubmissionDependencies,
  transaction: Transaction,
  startedAt: Date,
  submitClaimId: string,
  attempts: number,
): Promise<Result<SubmissionClaim, DomainError>> => {
  const { clock, ledger, transactions } = dependencies;
  const busy = err({ code: DOMAIN_ERROR.SERVICE_BUSY });
  const now = clock.now();
  if (now.getTime() - startedAt.getTime() >= SUBMIT_BUDGET_MS) return busy;

  const written = await ledger.claim({
    transactionId: transaction.id,
    submitClaimId,
    submittedAt: now.toISOString(),
  });
  if (written.ok && written.value === CLAIM_RESULT.CLAIMED) {
    return ok({ transaction, owned: true });
  }

  // The write may have been applied even though it reported a failure.
  const read = await transactions.findById(transaction.id);
  if (!read.ok || !read.value) return busy;

  const stored = read.value;
  if (stored.submitClaimId === submitClaimId) {
    return ok({ transaction: stored, owned: true });
  }
  if (stored.submittedAt || isFinalStatus(stored.status)) {
    return ok({ transaction: stored, owned: false });
  }
  if (stored.status !== TRANSACTION_STATUS.PROCESSING || attempts <= 1)
    return busy;

  return attemptClaim(
    dependencies,
    stored,
    startedAt,
    submitClaimId,
    attempts - 1,
  );
};

export const claimSubmission = (
  dependencies: ClaimSubmissionDependencies,
  transaction: Transaction,
  startedAt: Date,
): Promise<Result<SubmissionClaim, DomainError>> =>
  // One id for every attempt, so a write that lands late is still recognised.
  attemptClaim(
    dependencies,
    transaction,
    startedAt,
    dependencies.ids.generate(),
    CLAIM_ATTEMPTS,
  );
