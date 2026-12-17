import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import { andThen, err, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { chargeTimeLimit } from '../../domain/rules/charge-time-limit.js';
import { buildGatewayReference } from '../../domain/rules/gateway-reference.js';
import { isFinalStatus } from '../../domain/rules/is-final-status.js';
import { readTransaction } from '../services/read-transaction.js';
import { requireFound } from '../services/require-found.js';
import { claimSubmission } from '../services/claim-submission.js';
import type {
  ProcessPaymentCommand,
  ProcessPaymentDependencies,
} from './process-payment.types.js';
import { submitCharge } from '../services/submit-charge.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';
import { RESERVE_RESULT } from '../../domain/ports/ledger-results.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';

const ensureReserved = async (
  { ledger, clock, ids, transactions }: ProcessPaymentDependencies,
  transaction: Transaction,
): Promise<Result<Transaction, DomainError>> => {
  if (transaction.status !== TRANSACTION_STATUS.PENDING) return ok(transaction);

  const reserved = await ledger.reserve({
    transactionId: transaction.id,
    productId: transaction.productId,
    customerId: transaction.customerId,
    gatewayReference: buildGatewayReference(transaction.id, ids.generate()),
    reservedAt: clock.now().toISOString(),
  });
  if (reserved.ok && reserved.value === RESERVE_RESULT.OUT_OF_STOCK) {
    return err({ code: DOMAIN_ERROR.OUT_OF_STOCK });
  }

  // The stored state decides, also when the write reported a failure.
  const read = await transactions.findById(transaction.id);
  if (
    !read.ok ||
    !read.value ||
    read.value.status === TRANSACTION_STATUS.PENDING
  ) {
    return err({ code: DOMAIN_ERROR.SERVICE_BUSY });
  }
  return ok(read.value);
};

const submitOnce = async (
  dependencies: ProcessPaymentDependencies,
  transaction: Transaction,
  command: ProcessPaymentCommand,
  startedAt: Date,
): Promise<Result<Transaction, DomainError>> => {
  const { gatewayReference, submittedAt, status } = transaction;
  if (isFinalStatus(status) || submittedAt) return ok(transaction);
  if (!gatewayReference) return err({ code: DOMAIN_ERROR.SERVICE_BUSY });

  const customer = requireFound(
    await dependencies.customers.findById(transaction.customerId),
    DOMAIN_ERROR.CUSTOMER_NOT_FOUND,
  );
  if (!customer.ok) return err(customer.error);

  return andThen(
    claimSubmission(dependencies, transaction, startedAt),
    async (claim) => {
      if (!claim.owned) return ok(claim.transaction);

      await submitCharge(dependencies, {
        transaction: claim.transaction,
        reference: gatewayReference,
        customerEmail: customer.value.email,
        card: command,
        timeLimitMs: chargeTimeLimit(startedAt, dependencies.clock.now()),
      });
      return readTransaction(dependencies.transactions, transaction.id);
    },
  );
};

export const processPayment =
  (dependencies: ProcessPaymentDependencies) =>
  async (
    command: ProcessPaymentCommand,
  ): Promise<Result<Transaction, DomainError>> => {
    const startedAt = dependencies.clock.now();

    return andThen(
      readTransaction(dependencies.transactions, command.transactionId),
      async (stored) => {
        if (isFinalStatus(stored.status)) return ok(stored);

        return andThen(ensureReserved(dependencies, stored), (reserved) =>
          submitOnce(dependencies, reserved, command, startedAt),
        );
      },
    );
  };
