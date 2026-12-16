import { describe, expect, test } from '@jest/globals';

import type { Delivery } from '../../src/domain/entities/delivery.js';
import type { Transaction } from '../../src/domain/entities/transaction.js';
import {
  aCustomer,
  aProduct,
  aReservedTransaction,
  aTransaction,
} from '../../src/testing/fixtures.js';
import { createInMemoryStore } from '../../src/testing/in-memory-store.js';
import type { InMemoryStore } from '../../src/testing/in-memory-store.types.js';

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

const setup = (transaction: Transaction, stock = 5) => {
  const store = createInMemoryStore({
    products: [aProduct({ stock })],
    customers: [aCustomer({ expiresAt: 1 })],
    transactions: [transaction],
  });

  return {
    store,
    stock: () => store.data.products.get('product-1')?.stock,
    stored: () => store.data.transactions.get('tx-1'),
    customer: () => store.data.customers.get('customer-1'),
  };
};

const release = (
  store: InMemoryStore,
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
  reserve: (store: InMemoryStore) =>
    store.ledger.reserve({
      transactionId: 'tx-1',
      productId: 'product-1',
      customerId: 'customer-1',
      gatewayReference: 'tx-1_ref',
      reservedAt: now,
    }),
  claim: (store: InMemoryStore) =>
    store.ledger.claim({
      transactionId: 'tx-1',
      submitClaimId: 'second',
      submittedAt: now,
    }),
  attach: (store: InMemoryStore) =>
    store.ledger.attachGatewayTransaction({
      transactionId: 'tx-1',
      gatewayTransactionId: 'charge-1',
      updatedAt: now,
    }),
  release: (store: InMemoryStore, transaction: Transaction) =>
    release(store, transaction, false),
  releaseUnclaimed: (store: InMemoryStore, transaction: Transaction) =>
    release(store, transaction, true),
  approve: (store: InMemoryStore, transaction: Transaction) =>
    store.ledger.approve({
      transaction,
      delivery,
      updatedAt: now,
      expiresAt: 1000,
    }),
};

describe('CheckoutLedger contract', () => {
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
      const { store } = setup(transaction, stock);
      const before = structuredClone(store.data);

      await expect(writes[write](store, transaction)).resolves.toEqual({
        ok: true,
        value: outcome,
      });
      expect(store.data).toEqual(before);
    },
  );

  test('createPending never overwrites a transaction', async () => {
    const { store } = setup(claimed);
    const before = structuredClone(store.data);

    await expect(
      store.ledger.createPending({
        transaction: pending,
        customer: aCustomer({ fullName: 'Other' }),
      }),
    ).resolves.toEqual({ ok: true, value: 'ALREADY_EXISTS' });
    expect(store.data).toEqual(before);
  });

  test('reserve takes one unit and stops every expiry', async () => {
    const { store, stock, stored, customer } = setup({
      ...pending,
      expiresAt: 1,
    });

    await writes.reserve(store);

    expect(stock()).toBe(4);
    expect(stored()).toMatchObject({
      status: 'PROCESSING',
      gatewayReference: 'tx-1_ref',
      reservedAt: now,
    });
    expect(stored()?.expiresAt).toBeUndefined();
    expect(customer()?.expiresAt).toBeUndefined();
  });

  test('claim and attach record who sent the charge and its id', async () => {
    const { store, stored } = setup(reserved);

    await writes.claim(store);
    await writes.attach(store);

    expect(stored()).toMatchObject({
      submitClaimId: 'second',
      submittedAt: now,
      gatewayTransactionId: 'charge-1',
    });
  });

  test('release returns the unit and sets the expiry', async () => {
    const { store, stock, stored, customer } = setup(reserved);

    await writes.releaseUnclaimed(store, reserved);

    expect(stock()).toBe(6);
    expect(stored()).toMatchObject({ status: 'ERROR', expiresAt: 1000 });
    expect(customer()?.expiresAt).toBe(1000);
  });

  test('approve stores the delivery and sets the expiry', async () => {
    const { store, stock, stored, customer } = setup(claimed);

    await writes.approve(store, claimed);

    expect(stock()).toBe(5);
    expect(stored()).toMatchObject({ status: 'APPROVED', expiresAt: 1000 });
    expect(customer()?.expiresAt).toBe(1000);
    expect(store.data.deliveries.get('tx-1')).toEqual(delivery);
  });
});
