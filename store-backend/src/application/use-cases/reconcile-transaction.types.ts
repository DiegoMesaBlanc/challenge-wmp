import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';
import type { PaymentGateway } from '../../domain/ports/payment-gateway.js';
import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';
import type { Result } from '../../domain/result/result.types.js';
import type { ApplyCharge } from '../services/apply-charge.types.js';

export interface ReconcileTransactionDependencies {
  readonly transactions: TransactionRepository;
  readonly ledger: CheckoutLedger;
  readonly gateway: PaymentGateway;
  readonly clock: Clock;
  readonly applyCharge: ApplyCharge;
}

export type ReconcileTransaction = (
  transaction: Transaction,
) => Promise<Result<Transaction, DomainError>>;
