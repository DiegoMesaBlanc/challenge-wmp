import type { TransactionStatus } from './transaction-status.js';
import type { StatusReason } from './status-reason.js';
import type { Amounts } from './amounts.js';
import type { DeliveryAddress } from './delivery-address.js';

export interface Transaction {
  readonly id: string;
  readonly status: TransactionStatus;
  readonly productId: string;
  readonly quantity: number;
  readonly amounts: Amounts;
  readonly customerId: string;
  readonly deliveryAddress: DeliveryAddress;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly statusReason?: StatusReason;
  readonly reservedAt?: string;
  readonly submittedAt?: string;
  readonly submitClaimId?: string;
  readonly gatewayReference?: string;
  readonly gatewayTransactionId?: string;
  readonly expiresAt?: number;
}
