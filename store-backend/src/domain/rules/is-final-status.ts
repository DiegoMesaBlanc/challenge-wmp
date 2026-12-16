import type { TransactionStatus } from '../entities/transaction-status.js';

export const isFinalStatus = (status: TransactionStatus): boolean =>
  status !== 'PENDING' && status !== 'PROCESSING';
