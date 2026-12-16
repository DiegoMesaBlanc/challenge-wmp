import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';
import type { ReconcileTransaction } from './reconcile-transaction.types.js';

export interface GetTransactionDependencies {
  readonly transactions: TransactionRepository;
  readonly reconcile: ReconcileTransaction;
}
