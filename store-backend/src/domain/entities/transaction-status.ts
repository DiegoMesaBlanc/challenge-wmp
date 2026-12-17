import type { TRANSACTION_STATUS } from './transaction-status-values.js';

export type TransactionStatus =
  (typeof TRANSACTION_STATUS)[keyof typeof TRANSACTION_STATUS];
