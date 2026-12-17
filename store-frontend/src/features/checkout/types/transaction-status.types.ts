import type { TRANSACTION_STATUS } from '../constants/transaction-status/transaction-status';

export type TransactionStatus =
  (typeof TRANSACTION_STATUS)[keyof typeof TRANSACTION_STATUS];
