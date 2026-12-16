import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import { andThen, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { readTransaction } from '../services/read-transaction.js';
import type { GetTransactionDependencies } from './get-transaction.types.js';

export const getTransaction =
  ({ transactions, reconcile }: GetTransactionDependencies) =>
  async (id: string): Promise<Result<Transaction, DomainError>> =>
    andThen(readTransaction(transactions, id), async (stored) => {
      const reconciled = await reconcile(stored);
      return reconciled.ok ? reconciled : ok(stored);
    });
