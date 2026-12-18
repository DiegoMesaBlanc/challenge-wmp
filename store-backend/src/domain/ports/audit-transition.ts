import type { StatusReason } from '../entities/status-reason.js';
import type { TransactionStatus } from '../entities/transaction-status.js';
import type { TRANSITION_REASON } from './transition-reasons.js';

type TransitionReason =
  StatusReason | (typeof TRANSITION_REASON)[keyof typeof TRANSITION_REASON];

// One confirmed write on a transaction. It names the transaction by its id and
// carries closed values only, so it never holds personal data.
export interface AuditTransition {
  readonly transactionId: string;
  readonly from: TransactionStatus | null;
  readonly to: TransactionStatus;
  readonly reason: TransitionReason;
}
