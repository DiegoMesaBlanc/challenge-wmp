import type { Customer } from '../../../domain/entities/customer.js';
import type { Delivery } from '../../../domain/entities/delivery.js';
import type { Transaction } from '../../../domain/entities/transaction.js';
import { TRANSACTION_STATUS } from '../../../domain/entities/transaction-status-values.js';
import { maskAddress, maskEmail, maskName, maskPhone } from './mask.js';

// Each view lists its fields one by one, so a field added to a record does not
// reach the caller unless it is added here.
export const toTransactionView = (transaction: Transaction) => ({
  id: transaction.id,
  status: transaction.status,
  statusReason: transaction.statusReason,
  productId: transaction.productId,
  quantity: transaction.quantity,
  amounts: transaction.amounts,
  customerId: transaction.customerId,
  // The delivery is stored under the id of its transaction.
  deliveryId:
    transaction.status === TRANSACTION_STATUS.APPROVED
      ? transaction.id
      : undefined,
  createdAt: transaction.createdAt,
  updatedAt: transaction.updatedAt,
});

export const toCustomerView = (customer: Customer) => ({
  id: customer.id,
  fullName: maskName(customer.fullName),
  email: maskEmail(customer.email),
  phone: maskPhone(customer.phone),
  createdAt: customer.createdAt,
});

export const toDeliveryView = (delivery: Delivery) => ({
  id: delivery.id,
  transactionId: delivery.transactionId,
  productId: delivery.productId,
  address: maskAddress(delivery.address),
  city: delivery.city,
  region: delivery.region,
  status: delivery.status,
  createdAt: delivery.createdAt,
});
