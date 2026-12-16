import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Transaction } from '../../domain/entities/transaction.js';
import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';
import type { Result } from '../../domain/result/result.types.js';
import { requireFound } from './require-found.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';

export const readTransaction = async (
  transactions: TransactionRepository,
  id: string,
): Promise<Result<Transaction, DomainError>> =>
  requireFound(
    await transactions.findById(id),
    DOMAIN_ERROR.TRANSACTION_NOT_FOUND,
  );
