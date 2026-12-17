import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import type { GatewayCharge } from '../../domain/ports/payment-gateway.js';
import { map, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { finalExpiry } from '../../domain/rules/expiry.js';
import type {
  ApplyCharge,
  ApplyChargeDependencies,
} from './apply-charge.types.js';
import { releaseReservation } from './release-reservation.js';
import { TRANSACTION_STATUS } from '../../domain/entities/transaction-status-values.js';
import { DELIVERY_STATUS } from '../../domain/entities/delivery-status-values.js';

const matches = (transaction: Transaction, charge: GatewayCharge): boolean =>
  charge.reference === transaction.gatewayReference &&
  charge.amountInCents === transaction.amounts.totalInCents &&
  charge.currency === transaction.amounts.currency;

const approve = async (
  { ledger, clock }: ApplyChargeDependencies,
  transaction: Transaction,
): Promise<Result<undefined, DomainError>> => {
  const now = clock.now();
  const updatedAt = now.toISOString();
  const expiresAt = finalExpiry(now);
  const { id, customerId, productId, deliveryAddress } = transaction;
  const written = await ledger.approve({
    transaction,
    delivery: {
      ...deliveryAddress,
      id,
      transactionId: id,
      customerId,
      productId,
      status: DELIVERY_STATUS.ASSIGNED,
      createdAt: updatedAt,
      expiresAt,
    },
    updatedAt,
    expiresAt,
  });

  return map(written, () => undefined);
};

export const applyCharge =
  (dependencies: ApplyChargeDependencies): ApplyCharge =>
  async (transaction, charge) => {
    if (!matches(transaction, charge)) {
      dependencies.auditLog.paymentMismatch({
        transactionId: transaction.id,
        chargeId: charge.id,
      });
      return ok(undefined);
    }

    switch (charge.status) {
      case TRANSACTION_STATUS.PENDING: {
        const written = await dependencies.ledger.attachGatewayTransaction({
          transactionId: transaction.id,
          gatewayTransactionId: charge.id,
          updatedAt: dependencies.clock.now().toISOString(),
        });
        return map(written, () => undefined);
      }
      case TRANSACTION_STATUS.APPROVED:
        return approve(dependencies, transaction);
      case TRANSACTION_STATUS.DECLINED:
      case TRANSACTION_STATUS.VOIDED:
      case TRANSACTION_STATUS.ERROR:
        return releaseReservation(dependencies, {
          transaction,
          status: charge.status,
          statusReason: charge.status,
          onlyIfUnclaimed: false,
        });
    }
  };
