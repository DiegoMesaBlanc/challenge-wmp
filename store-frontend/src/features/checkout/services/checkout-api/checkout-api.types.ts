import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { CreateOrderInput } from '../../types/order.types';
import type { PaymentInput } from '../../types/payment.types';
import type { Transaction } from '../../types/transaction.types';

export interface CheckoutApi {
  getConfig(): Promise<CheckoutConfig>;
  createTransaction(order: CreateOrderInput): Promise<Transaction>;
  pay(transactionId: string, payment: PaymentInput): Promise<Transaction>;
  getTransaction(transactionId: string): Promise<Transaction>;
}
