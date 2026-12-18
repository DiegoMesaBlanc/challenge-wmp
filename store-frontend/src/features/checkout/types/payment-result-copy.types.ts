// What the customer reads when a payment has its final answer.
export interface PaymentResultCopy {
  readonly title: string;
  readonly message: string;
  readonly tone: 'success' | 'failure';
  // A new card can be tried; an approved payment cannot be paid twice.
  readonly canRetry: boolean;
}
