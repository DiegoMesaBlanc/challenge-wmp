import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import type { GatewayCharge } from '../../domain/ports/payment-gateway.js';
import { andThen, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { readTransaction } from '../services/read-transaction.js';
import { releaseReservation } from '../services/release-reservation.js';
import type {
  ReconcileTransaction,
  ReconcileTransactionDependencies,
} from './reconcile-transaction.types.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';
import { STATUS_REASON } from '../../domain/entities/status-reason-values.js';

// Longer than the function timeout, so no request can still be submitting.
const UNCLAIMED_RELEASE_MS = 30_000;

const releaseIfAbandoned = async (
  dependencies: ReconcileTransactionDependencies,
  transaction: Transaction,
): Promise<Result<Transaction, DomainError>> => {
  const { reservedAt, id } = transaction;
  const now = dependencies.clock.now().getTime();
  if (!reservedAt || now - Date.parse(reservedAt) <= UNCLAIMED_RELEASE_MS) {
    return ok(transaction);
  }

  return andThen(
    releaseReservation(dependencies, {
      transaction,
      status: TRANSACTION_STATUS.ERROR,
      statusReason: STATUS_REASON.NOT_SUBMITTED,
      onlyIfUnclaimed: true,
    }),
    () => readTransaction(dependencies.transactions, id),
  );
};

const findCharge = async (
  { gateway }: ReconcileTransactionDependencies,
  { gatewayTransactionId, gatewayReference }: Transaction,
): Promise<Result<GatewayCharge | undefined, DomainError>> => {
  if (gatewayTransactionId) {
    return gateway.findChargeById(gatewayTransactionId);
  }
  if (gatewayReference) {
    return gateway.findChargeByReference(gatewayReference);
  }
  return ok(undefined);
};

const settleFromGateway = async (
  dependencies: ReconcileTransactionDependencies,
  transaction: Transaction,
): Promise<Result<Transaction, DomainError>> =>
  andThen(findCharge(dependencies, transaction), async (charge) => {
    if (!charge) return ok(transaction);

    return andThen(dependencies.applyCharge(transaction, charge), () =>
      readTransaction(dependencies.transactions, transaction.id),
    );
  });

export const reconcileTransaction =
  (dependencies: ReconcileTransactionDependencies): ReconcileTransaction =>
  async (transaction) => {
    if (transaction.status !== TRANSACTION_STATUS.PROCESSING)
      return ok(transaction);

    return transaction.submittedAt
      ? settleFromGateway(dependencies, transaction)
      : releaseIfAbandoned(dependencies, transaction);
  };
