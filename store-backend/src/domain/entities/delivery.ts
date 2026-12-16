import type { DeliveryAddress } from './delivery-address.js';

export interface Delivery extends DeliveryAddress {
  readonly id: string;
  readonly transactionId: string;
  readonly customerId: string;
  readonly productId: string;
  readonly status: 'ASSIGNED';
  readonly createdAt: string;
  readonly expiresAt: number;
}
