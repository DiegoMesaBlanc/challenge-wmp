import type { DeliveryAddress } from './delivery-address.js';
import type { DELIVERY_STATUS } from './delivery-status-values.js';

export interface Delivery extends DeliveryAddress {
  readonly id: string;
  readonly transactionId: string;
  readonly customerId: string;
  readonly productId: string;
  readonly status: typeof DELIVERY_STATUS.ASSIGNED;
  readonly createdAt: string;
  readonly expiresAt: number;
}
