import { describe, expect, test } from '@jest/globals';

import { createFakeClock } from '../../testing/fake-clock.js';
import { createFakeIds } from '../../testing/fake-ids.js';
import { aCustomer, aProduct, aTransaction } from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { createTransaction } from './create-transaction.js';

const { fullName, email, phone } = aCustomer();
const command = {
  transactionId: 'tx-1',
  productId: 'product-1',
  customer: { fullName, email, phone },
  delivery: aTransaction().deliveryAddress,
};

const setup = () => {
  const store = createInMemoryStore({ products: [aProduct()] });
  const dependencies = {
    products: store.products,
    customers: store.customers,
    transactions: store.transactions,
    ledger: store.ledger,
    clock: createFakeClock(),
    ids: createFakeIds(),
    fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  };

  return { store, dependencies, create: createTransaction(dependencies) };
};

const conflict = { ok: false, error: { code: 'IDEMPOTENCY_CONFLICT' } };
const busy = { ok: false, error: { code: 'SERVICE_BUSY' } };

describe('createTransaction', () => {
  test('stores a pending transaction with server side amounts and expiry', async () => {
    const { store, create } = setup();
    const expiresAt = Date.parse('2026-01-11T12:00:00.000Z') / 1000;

    await expect(create(command)).resolves.toEqual({
      ok: true,
      value: {
        ...aTransaction({ customerId: 'id-1' }),
        expiresAt,
      },
    });
    expect(store.data.customers.get('id-1')).toMatchObject({
      email,
      expiresAt,
    });
    expect(store.data.products.get('product-1')?.stock).toBe(10);
  });

  test('returns the stored transaction for an identical request', async () => {
    const { store, create } = setup();
    const first = await create(command);

    await expect(create(command)).resolves.toEqual(first);
    expect(store.calls.filter((call) => call === 'createPending')).toHaveLength(
      1,
    );
  });

  test.each([
    ['product', { ...command, productId: 'product-2' }],
    [
      'name',
      { ...command, customer: { ...command.customer, fullName: 'Other' } },
    ],
    [
      'email',
      {
        ...command,
        customer: { ...command.customer, email: 'other@example.com' },
      },
    ],
    ['phone', { ...command, customer: { ...command.customer, phone: '300' } }],
    [
      'address',
      { ...command, delivery: { ...command.delivery, address: 'Other' } },
    ],
    ['city', { ...command, delivery: { ...command.delivery, city: 'Cali' } }],
    [
      'region',
      { ...command, delivery: { ...command.delivery, region: 'Valle' } },
    ],
  ])('rejects a reused id with another %s', async (_, changed) => {
    const { create } = setup();
    await create(command);

    await expect(create(changed)).resolves.toEqual(conflict);
  });

  test('rejects a replay whose customer no longer exists', async () => {
    const { store, create } = setup();
    await create(command);
    store.data.customers.clear();

    await expect(create(command)).resolves.toEqual(conflict);
  });

  test('does not call a replay a conflict when the customer read fails', async () => {
    const { store, create } = setup();
    await create(command);
    store.fail('findCustomer');

    await expect(create(command)).resolves.toEqual(busy);
  });

  test('gives two concurrent requests the same transaction', async () => {
    const { store, create } = setup();

    const [first, second] = await Promise.all([
      create(command),
      create(command),
    ]);

    expect(first).toEqual(second);
    expect(first).toMatchObject({ ok: true, value: { id: 'tx-1' } });
    expect(store.data.customers.size).toBe(1);
  });

  test('reports a lost race whose winner cannot be read', async () => {
    const { store, dependencies } = setup();
    const create = createTransaction({
      ...dependencies,
      ledger: {
        ...store.ledger,
        createPending: async () => ({ ok: true, value: 'ALREADY_EXISTS' }),
      },
    });

    await expect(create(command)).resolves.toEqual(busy);
  });

  test.each(['findTransaction', 'findProduct', 'createPending'] as const)(
    'reports a failure of %s',
    async (operation) => {
      const { store, create } = setup();
      store.fail(operation);

      await expect(create(command)).resolves.toEqual(busy);
    },
  );

  test('rejects an unknown product', async () => {
    const { create } = setup();

    await expect(create({ ...command, productId: 'unknown' })).resolves.toEqual(
      { ok: false, error: { code: 'PRODUCT_NOT_FOUND' } },
    );
  });

  test('rejects a sold out product', async () => {
    const { store, create } = setup();
    store.data.products.set('product-1', aProduct({ stock: 0 }));

    await expect(create(command)).resolves.toEqual({
      ok: false,
      error: { code: 'OUT_OF_STOCK' },
    });
    expect(store.data.transactions.size).toBe(0);
  });
});
