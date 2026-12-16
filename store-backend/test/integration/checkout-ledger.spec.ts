import { afterAll, describe, expect, test } from '@jest/globals';

import type { Delivery } from '../../src/domain/entities/delivery.js';
import type { Transaction } from '../../src/domain/entities/transaction.js';
import {
  aCustomer,
  aProduct,
  aReservedTransaction,
  aTransaction,
} from '../../src/testing/fixtures.js';
import { createLedgerHarness } from '../support/ledger-harness.js';
import type { LedgerStore } from '../support/ledger-harness.types.js';

const now = '2026-01-10T12:00:00.000Z';
const pending = aTransaction();
const reserved = aReservedTransaction();
const claimed = aReservedTransaction({
  submittedAt: now,
  submitClaimId: 'first',
});
const approved = aReservedTransaction({ status: 'APPROVED' });
const released = aReservedTransaction({ status: 'ERROR' });

const delivery: Delivery = {
  ...pending.deliveryAddress,
  id: pending.id,
  transactionId: pending.id,
  customerId: pending.customerId,
  productId: pending.productId,
  status: 'ASSIGNED',
  createdAt: now,
  expiresAt: 1000,
};

const harness = createLedgerHarness();

const setup = async (transaction: Transaction, stock = 5) => {
  const store = await harness.seed({
    products: [aProduct({ stock })],
    customers: [aCustomer({ expiresAt: 1 })],
    transactions: [transaction],
  });

  return {
    store,
    stock: async () =>
      (await store.snapshot()).products.get('product-1')?.stock,
    stored: async () => (await store.snapshot()).transactions.get('tx-1'),
    customer: async () => (await store.snapshot()).customers.get('customer-1'),
  };
};

const release = (
  store: LedgerStore,
  transaction: Transaction,
  onlyIfUnclaimed: boolean,
) =>
  store.ledger.release({
    transaction,
    status: 'ERROR',
    statusReason: 'ERROR',
    updatedAt: now,
    expiresAt: 1000,
    onlyIfUnclaimed,
  });

const writes = {
  reserve: (store: LedgerStore) =>
    store.ledger.reserve({
      transactionId: 'tx-1',
      productId: 'product-1',
      customerId: 'customer-1',
      gatewayReference: 'tx-1_ref',
      reservedAt: now,
    }),
  claim: (store: LedgerStore) =>
    store.ledger.claim({
      transactionId: 'tx-1',
      submitClaimId: 'second',
      submittedAt: now,
    }),
  attach: (store: LedgerStore) =>
    store.ledger.attachGatewayTransaction({
      transactionId: 'tx-1',
      gatewayTransactionId: 'charge-1',
      updatedAt: now,
    }),
  release: (store: LedgerStore, transaction: Transaction) =>
    release(store, transaction, false),
  releaseUnclaimed: (store: LedgerStore, transaction: Transaction) =>
    release(store, transaction, true),
  approve: (store: LedgerStore, transaction: Transaction) =>
    store.ledger.approve({
      transaction,
      delivery,
      updatedAt: now,
      expiresAt: 1000,
    }),
};

describe('CheckoutLedger contract', () => {
  afterAll(harness.close);

  test.each([
    ['reserve', 'a reserved one without stock', reserved, 0, 'NOT_PENDING'],
    ['reserve', 'a pending one without stock', pending, 0, 'OUT_OF_STOCK'],
    ['claim', 'a pending one', pending, 5, 'NOT_CLAIMABLE'],
    ['claim', 'a released one', released, 5, 'NOT_CLAIMABLE'],
    ['claim', 'a claimed one', claimed, 5, 'NOT_CLAIMABLE'],
    ['attach', 'a pending one', pending, 5, 'NOT_PROCESSING'],
    ['attach', 'an approved one', approved, 5, 'NOT_PROCESSING'],
    ['release', 'a pending one', pending, 5, 'NOT_APPLIED'],
    ['release', 'a released one', released, 5, 'NOT_APPLIED'],
    ['release', 'an approved one', approved, 5, 'NOT_APPLIED'],
    ['releaseUnclaimed', 'a claimed one', claimed, 5, 'NOT_APPLIED'],
    ['approve', 'a pending one', pending, 5, 'NOT_APPLIED'],
    ['approve', 'a released one', released, 5, 'NOT_APPLIED'],
  ] as const)(
    '%s changes nothing on %s',
    async (write, _, transaction, stock, outcome) => {
      const { store } = await setup(transaction, stock);
      const before = await store.snapshot();

      await expect(writes[write](store, transaction)).resolves.toEqual({
        ok: true,
        value: outcome,
      });
      await expect(store.snapshot()).resolves.toEqual(before);
    },
  );

  test('createPending never overwrites a transaction', async () => {
    const { store } = await setup(claimed);
    const before = await store.snapshot();

    await expect(
      store.ledger.createPending({
        transaction: pending,
        customer: aCustomer({ id: 'customer-2' }),
      }),
    ).resolves.toEqual({ ok: true, value: 'ALREADY_EXISTS' });
    await expect(store.snapshot()).resolves.toEqual(before);
  });

  test('createPending stores the transaction and its customer', async () => {
    const store = await harness.seed({
      products: [],
      customers: [],
      transactions: [],
    });

    await expect(
      store.ledger.createPending({
        transaction: pending,
        customer: aCustomer(),
      }),
    ).resolves.toEqual({ ok: true, value: 'CREATED' });

    const { transactions, customers } = await store.snapshot();
    expect(transactions.get('tx-1')).toEqual(pending);
    expect(customers.get('customer-1')).toEqual(aCustomer());
  });

  test('createPending never overwrites a customer', async () => {
    const { store } = await setup(claimed);
    const before = await store.snapshot();

    await expect(
      store.ledger.createPending({
        transaction: aTransaction({ id: 'tx-2' }),
        customer: aCustomer(),
      }),
    ).resolves.toEqual({ ok: false, error: { code: 'SERVICE_BUSY' } });
    await expect(store.snapshot()).resolves.toEqual(before);
  });

  test('approve never overwrites a delivery', async () => {
    const other = aReservedTransaction({ id: 'tx-2' });
    const store = await harness.seed({
      products: [aProduct()],
      customers: [aCustomer()],
      transactions: [claimed, other],
    });
    await writes.approve(store, claimed);
    const before = await store.snapshot();

    await expect(writes.approve(store, other)).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    await expect(store.snapshot()).resolves.toEqual(before);
  });

  test.each([
    ['reserve', pending],
    ['release', reserved],
    ['approve', reserved],
  ] as const)(
    '%s writes nothing when the customer is missing',
    async (write, transaction) => {
      const store = await harness.seed({
        products: [aProduct({ stock: 5 })],
        customers: [],
        transactions: [transaction],
      });
      const before = await store.snapshot();

      await expect(writes[write](store, transaction)).resolves.toEqual({
        ok: false,
        error: { code: 'SERVICE_BUSY' },
      });
      await expect(store.snapshot()).resolves.toEqual(before);
    },
  );

  test('release writes nothing when the product is missing', async () => {
    const store = await harness.seed({
      products: [],
      customers: [aCustomer()],
      transactions: [reserved],
    });
    const before = await store.snapshot();

    await expect(writes.release(store, reserved)).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    await expect(store.snapshot()).resolves.toEqual(before);
  });

  test('reserve takes one unit and stops every expiry', async () => {
    const { store, stock, stored, customer } = await setup({
      ...pending,
      expiresAt: 1,
    });

    await writes.reserve(store);

    await expect(stock()).resolves.toBe(4);
    await expect(stored()).resolves.toMatchObject({
      status: 'PROCESSING',
      gatewayReference: 'tx-1_ref',
      reservedAt: now,
    });
    expect((await stored())?.expiresAt).toBeUndefined();
    expect((await customer())?.expiresAt).toBeUndefined();
  });

  test('claim and attach record who sent the charge and its id', async () => {
    const { store, stored } = await setup(reserved);

    await writes.claim(store);
    await writes.attach(store);

    await expect(stored()).resolves.toMatchObject({
      submitClaimId: 'second',
      submittedAt: now,
      gatewayTransactionId: 'charge-1',
    });
  });

  test('release returns the unit and sets the expiry', async () => {
    const { store, stock, stored, customer } = await setup(reserved);

    await writes.releaseUnclaimed(store, reserved);

    await expect(stock()).resolves.toBe(6);
    await expect(stored()).resolves.toMatchObject({
      status: 'ERROR',
      statusReason: 'ERROR',
      expiresAt: 1000,
    });
    expect((await customer())?.expiresAt).toBe(1000);
  });

  test('approve stores the delivery and sets the expiry', async () => {
    const { store, stock, stored, customer } = await setup(claimed);

    await writes.approve(store, claimed);

    await expect(stock()).resolves.toBe(5);
    await expect(stored()).resolves.toMatchObject({
      status: 'APPROVED',
      expiresAt: 1000,
    });
    expect((await customer())?.expiresAt).toBe(1000);
    expect((await store.snapshot()).deliveries.get('tx-1')).toEqual(delivery);
  });

  test('parallel reservations never oversell the last unit', async () => {
    const transactions = ['tx-1', 'tx-2', 'tx-3', 'tx-4', 'tx-5'].map((id) =>
      aTransaction({ id }),
    );
    const store = await harness.seed({
      products: [aProduct({ stock: 1 })],
      customers: [aCustomer()],
      transactions,
    });

    const results = await Promise.all(
      transactions.map(({ id }) =>
        store.ledger.reserve({
          transactionId: id,
          productId: 'product-1',
          customerId: 'customer-1',
          gatewayReference: `${id}_ref`,
          reservedAt: now,
        }),
      ),
    );

    expect(
      results.filter((result) => result.ok && result.value === 'RESERVED'),
    ).toHaveLength(1);
    expect((await store.snapshot()).products.get('product-1')?.stock).toBe(0);
  });

  test('only one of several parallel claims wins', async () => {
    const { store } = await setup(reserved);

    const results = await Promise.all(
      ['a', 'b', 'c', 'd', 'e'].map((submitClaimId) =>
        store.ledger.claim({
          transactionId: 'tx-1',
          submitClaimId,
          submittedAt: now,
        }),
      ),
    );

    expect(
      results.filter((result) => result.ok && result.value === 'CLAIMED'),
    ).toHaveLength(1);
  });
});
