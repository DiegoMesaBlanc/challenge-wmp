import type { Transaction } from '../entities/transaction.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface TransactionRepository {
  findById(id: string): Promise<Result<Transaction | undefined, DomainError>>;
}
