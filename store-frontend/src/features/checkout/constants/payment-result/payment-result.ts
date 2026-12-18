import type { PaymentResultCopy } from '../../types/payment-result-copy.types';
import type { TransactionStatus } from '../../types/transaction-status.types';
import { TRANSACTION_STATUS } from '../transaction-status/transaction-status';

// Only the statuses that end a payment have a text: a PENDING or PROCESSING
// transaction still has no answer to show.
export const PAYMENT_RESULT_COPY: Partial<
  Record<TransactionStatus, PaymentResultCopy>
> = {
  [TRANSACTION_STATUS.APPROVED]: {
    title: 'Payment approved',
    message: 'Thank you! Your order is confirmed.',
    tone: 'success',
    canRetry: false,
  },
  [TRANSACTION_STATUS.DECLINED]: {
    title: 'Payment declined',
    message: 'The payment was not accepted. You can try with another card.',
    tone: 'failure',
    canRetry: true,
  },
  [TRANSACTION_STATUS.VOIDED]: {
    title: 'Payment voided',
    message: 'This payment was voided.',
    tone: 'failure',
    canRetry: false,
  },
  [TRANSACTION_STATUS.ERROR]: {
    title: 'Payment failed',
    message: 'Something went wrong with the payment. You can try again.',
    tone: 'failure',
    canRetry: true,
  },
};
