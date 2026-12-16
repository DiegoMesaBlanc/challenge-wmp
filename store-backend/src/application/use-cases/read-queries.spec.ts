import { describe, expect, test } from '@jest/globals';

import type { Delivery } from '../../domain/entities/delivery.js';
import { aCustomer, aProduct, aTransaction } from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { getCheckoutConfig } from './get-checkout-config.js';
import { getCustomer } from './get-customer.js';
import { getDelivery } from './get-delivery.js';
import { getProduct } from './get-product.js';
import { getStock } from './get-stock.js';
import { listProducts } from './list-products.js';
import { listStock } from './list-stock.js';

const delivery: Delivery = {
  ...aTransaction().deliveryAddress,
  id: 'tx-1',
  transactionId: 'tx-1',
  customerId: 'customer-1',
  productId: 'product-1',
  status: 'ASSIGNED',
  createdAt: '2026-01-10T12:00:00.000Z',
  expiresAt: 1,
};

const soldOut = aProduct({ id: 'product-2', stock: 0 });

const setup = () => {
  const store = createInMemoryStore({
    products: [aProduct(), soldOut],
    customers: [aCustomer()],
  });
  store.data.deliveries.set(delivery.id, delivery);
  return store;
};

const notFound = (code: string) => ({ ok: false, error: { code } });

describe('read queries', () => {
  test('list the catalog and its stock', async () => {
    const store = setup();

    await expect(listProducts(store.products)()).resolves.toEqual({
      ok: true,
      value: [aProduct(), soldOut],
    });
    await expect(listStock(store.products)()).resolves.toEqual({
      ok: true,
      value: [
        { productId: 'product-1', units: 10 },
        { productId: 'product-2', units: 0 },
      ],
    });
  });

  test('find one record by id', async () => {
    const store = setup();

    await expect(getProduct(store.products)('product-1')).resolves.toEqual({
      ok: true,
      value: aProduct(),
    });
    await expect(getStock(store.products)('product-2')).resolves.toEqual({
      ok: true,
      value: { productId: 'product-2', units: 0 },
    });
    await expect(getCustomer(store.customers)('customer-1')).resolves.toEqual({
      ok: true,
      value: aCustomer(),
    });
    await expect(getDelivery(store.deliveries)('tx-1')).resolves.toEqual({
      ok: true,
      value: delivery,
    });
  });

  test('answer not found for unknown ids', async () => {
    const store = setup();

    await expect(getProduct(store.products)('x')).resolves.toEqual(
      notFound('PRODUCT_NOT_FOUND'),
    );
    await expect(getStock(store.products)('x')).resolves.toEqual(
      notFound('PRODUCT_NOT_FOUND'),
    );
    await expect(getCustomer(store.customers)('x')).resolves.toEqual(
      notFound('CUSTOMER_NOT_FOUND'),
    );
    await expect(getDelivery(store.deliveries)('x')).resolves.toEqual(
      notFound('DELIVERY_NOT_FOUND'),
    );
  });

  test('pass a storage failure through', async () => {
    const store = setup();
    store.fail('findProduct');

    await expect(getProduct(store.products)('product-1')).resolves.toEqual(
      notFound('SERVICE_BUSY'),
    );
  });

  test('return the checkout configuration', () => {
    const config = {
      fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
      currency: 'COP',
      paymentApiUrl: 'https://payments.example.com/v1',
      publicKey: 'pub_test',
    } as const;

    expect(getCheckoutConfig(config)()).toEqual({ ok: true, value: config });
  });
});
