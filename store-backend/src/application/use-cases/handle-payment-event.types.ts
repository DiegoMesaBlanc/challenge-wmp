import type { PaymentEventVerifier } from '../../domain/ports/payment-event-verifier.js';
import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';
import type { ReconcileTransaction } from './reconcile-transaction.types.js';

export interface HandlePaymentEventDependencies {
  readonly verifier: PaymentEventVerifier;
  readonly transactions: TransactionRepository;
  readonly reconcile: ReconcileTransaction;
}
