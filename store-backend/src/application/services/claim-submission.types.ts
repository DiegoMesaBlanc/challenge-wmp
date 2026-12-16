import type { Transaction } from '../../domain/entities/transaction.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';
import type { IdGenerator } from '../../domain/ports/id-generator.js';
import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';

export interface ClaimSubmissionDependencies {
  readonly transactions: TransactionRepository;
  readonly ledger: CheckoutLedger;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export interface SubmissionClaim {
  readonly transaction: Transaction;
  readonly owned: boolean;
}
