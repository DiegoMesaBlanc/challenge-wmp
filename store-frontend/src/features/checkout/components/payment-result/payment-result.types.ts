import type { PaymentResultCopy } from '../../types/payment-result-copy.types';
import type { Transaction } from '../../types/transaction.types';

export interface PaymentResultProps {
  readonly transaction: Transaction;
  readonly copy: PaymentResultCopy;
  readonly productName: string;
  readonly onBack: () => void;
  // Starts the purchase again with a new card.
  readonly onRetry: () => void;
}
