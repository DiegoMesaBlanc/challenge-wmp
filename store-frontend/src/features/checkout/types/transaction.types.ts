import type { Currency } from '../../../shared/types/currency.types';
import type { TransactionStatus } from './transaction-status.types';

export interface Amounts {
  readonly productInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalInCents: number;
  readonly currency: Currency;
}

export interface Transaction {
  readonly id: string;
  readonly status: TransactionStatus;
  readonly statusReason?: string;
  readonly productId: string;
  readonly quantity: number;
  readonly amounts: Amounts;
  readonly customerId: string;
  readonly deliveryId?: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}
