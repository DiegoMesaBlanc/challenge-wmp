import type { TransactionStatus } from '../entities/transaction-status.js';
import { TRANSACTION_STATUS } from '../entities/transaction-status-values.js';

export const isFinalStatus = (status: TransactionStatus): boolean =>
  status !== TRANSACTION_STATUS.PENDING &&
  status !== TRANSACTION_STATUS.PROCESSING;
