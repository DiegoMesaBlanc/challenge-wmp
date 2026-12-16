import type { Product } from '../domain/entities/product.js';
import type { Customer } from '../domain/entities/customer.js';
import type { Transaction } from '../domain/entities/transaction.js';
import type { Amounts } from '../domain/entities/amounts.js';
import type { DeliveryAddress } from '../domain/entities/delivery-address.js';
import type { GatewayCharge } from '../domain/ports/payment-gateway.js';

export const aProduct = (overrides?: Partial<Product>): Product => ({
  id: 'product-1',
  name: 'Test Product',
  description: 'A test product',
  priceInCents: 8990000,
  currency: 'COP',
  stock: 10,
  imageUrl: 'https://example.com/product.jpg',
  ...overrides,
});

export const aCustomer = (overrides?: Partial<Customer>): Customer => ({
  id: 'customer-1',
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '3001234567',
  createdAt: '2026-01-10T12:00:00.000Z',
  ...overrides,
});

const baseAmounts: Amounts = {
  productInCents: 8990000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  totalInCents: 10290000,
  currency: 'COP',
};

const baseDeliveryAddress: DeliveryAddress = {
  address: 'Calle 1 # 2-3',
  city: 'Bogota',
  region: 'Cundinamarca',
};

export const aTransaction = (
  overrides?: Partial<Transaction>,
): Transaction => ({
  id: 'tx-1',
  status: 'PENDING',
  productId: 'product-1',
  quantity: 1,
  amounts: baseAmounts,
  customerId: 'customer-1',
  deliveryAddress: baseDeliveryAddress,
  createdAt: '2026-01-10T12:00:00.000Z',
  updatedAt: '2026-01-10T12:00:00.000Z',
  ...overrides,
});

export const aReservedTransaction = (
  overrides?: Partial<Transaction>,
): Transaction =>
  aTransaction({
    status: 'PROCESSING',
    gatewayReference: 'tx-1_ref',
    reservedAt: '2026-01-10T12:00:00.000Z',
    ...overrides,
  });

export const aCharge = (overrides?: Partial<GatewayCharge>): GatewayCharge => ({
  id: 'charge-1',
  reference: 'tx-1_ref',
  status: 'APPROVED',
  amountInCents: 10290000,
  currency: 'COP',
  ...overrides,
});
