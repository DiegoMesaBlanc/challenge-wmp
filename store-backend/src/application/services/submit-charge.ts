import type { StatusReason } from '../../domain/entities/status-reason.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import { releaseReservation } from './release-reservation.js';
import type {
  ChargeSubmission,
  SubmitChargeDependencies,
} from './submit-charge.types.js';
import { CHARGE_OUTCOME } from '../../domain/ports/charge-outcome-kinds.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';
import { STATUS_REASON } from '../../domain/entities/status-reason-values.js';

const release = (
  dependencies: SubmitChargeDependencies,
  transaction: Transaction,
  statusReason: StatusReason,
) =>
  releaseReservation(dependencies, {
    transaction,
    status: TRANSACTION_STATUS.ERROR,
    statusReason,
    onlyIfUnclaimed: false,
  });

// Reconciliation cannot retry this release, because the gateway has no charge
// to look up, so a failed write is attempted once more here.
const releaseWithoutCharge = async (
  dependencies: SubmitChargeDependencies,
  transaction: Transaction,
  statusReason: StatusReason,
): Promise<void> => {
  const released = await release(dependencies, transaction, statusReason);
  if (!released.ok) await release(dependencies, transaction, statusReason);
};

// A rejected request releases the unit when the gateway holds no charge for it.
const resolveRejected = async (
  dependencies: SubmitChargeDependencies,
  transaction: Transaction,
  reference: string,
): Promise<void> => {
  const found = await dependencies.gateway.findChargeByReference(reference);
  if (!found.ok) return;

  if (found.value) await dependencies.applyCharge(transaction, found.value);
  else {
    await releaseWithoutCharge(
      dependencies,
      transaction,
      STATUS_REASON.REJECTED_BY_GATEWAY,
    );
  }
};

// A failed write for an existing charge is retried by the next reconciliation.
export const submitCharge = async (
  dependencies: SubmitChargeDependencies,
  {
    transaction,
    reference,
    customerEmail,
    card,
    timeLimitMs,
  }: ChargeSubmission,
): Promise<void> => {
  const outcome = await dependencies.gateway.createCharge({
    reference,
    amountInCents: transaction.amounts.totalInCents,
    currency: transaction.amounts.currency,
    customerEmail,
    cardToken: card.cardToken,
    acceptanceToken: card.acceptanceToken,
    personalDataToken: card.personalDataToken,
    installments: card.installments,
    timeLimitMs,
  });

  switch (outcome.kind) {
    case CHARGE_OUTCOME.ACCEPTED:
      await dependencies.applyCharge(transaction, outcome.charge);
      break;
    case CHARGE_OUTCOME.REJECTED_CREDENTIALS:
      await releaseWithoutCharge(
        dependencies,
        transaction,
        STATUS_REASON.GATEWAY_CREDENTIALS,
      );
      break;
    case CHARGE_OUTCOME.REJECTED:
      await resolveRejected(dependencies, transaction, reference);
      break;
    case CHARGE_OUTCOME.UNKNOWN:
      break;
  }
};
