import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import type { AuditLog } from '../../domain/ports/audit-log.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';
import type { GatewayCharge } from '../../domain/ports/payment-gateway.js';
import type { Result } from '../../domain/result/result.types.js';

export interface ApplyChargeDependencies {
  readonly ledger: CheckoutLedger;
  readonly clock: Clock;
  readonly auditLog: Pick<AuditLog, 'paymentMismatch'>;
}

export type ApplyCharge = (
  transaction: Transaction,
  charge: GatewayCharge,
) => Promise<Result<undefined, DomainError>>;
