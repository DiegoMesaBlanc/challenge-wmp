import { describe, expect, jest, test } from '@jest/globals';

import type { Transaction } from '../../domain/entities/transaction.js';
import type { AuditLog } from '../../domain/ports/audit-log.js';
import type { GatewayCharge } from '../../domain/ports/payment-gateway.js';
import { createFakeClock } from '../../testing/fake-clock.js';
import { createFakeGateway } from '../../testing/fake-gateway.js';
import {
  aCharge,
  aCustomer,
  aProduct,
  aReservedTransaction,
  aTransaction,
} from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { applyCharge } from '../services/apply-charge.js';
import { auditedCheckoutLedger } from '../services/audited-checkout-ledger.js';
import { reconcileTransaction } from './reconcile-transaction.js';

const submitted = aReservedTransaction({
  submittedAt: '2026-01-10T12:00:00.000Z',
  submitClaimId: 'claim-1',
});

const setup = (stored: Transaction = submitted, charge?: GatewayCharge) => {
  const store = createInMemoryStore({
    products: [aProduct({ stock: 9 })],
    customers: [aCustomer()],
    transactions: [stored],
  });
  const fake = createFakeGateway();
  if (charge) fake.charges.set(charge.id, charge);
  const clock = createFakeClock();
  const auditLog = {
    paymentMismatch: jest.fn<AuditLog['paymentMismatch']>(),
    transition: jest.fn<AuditLog['transition']>(),
  };
  const ledger = auditedCheckoutLedger(store.ledger, auditLog);
  const reconcile = reconcileTransaction({
    transactions: store.transactions,
    ledger,
    gateway: fake.gateway,
    clock,
    applyCharge: applyCharge({ ledger, clock, auditLog }),
  });

  return {
    store,
    fake,
    clock,
    auditLog,
    trail: () => auditLog.transition.mock.calls.map(([entry]) => entry),
    reconcile: () => reconcile(stored),
    stock: () => store.data.products.get('product-1')?.stock,
  };
};

describe('reconcileTransaction', () => {
  test.each<Transaction>([
    aTransaction(),
    { ...submitted, status: 'APPROVED' },
  ])('leaves a $status transaction alone', async (transaction) => {
    const { store, fake, reconcile } = setup(transaction);

    await expect(reconcile()).resolves.toEqual({
      ok: true,
      value: transaction,
    });
    expect(store.calls).toEqual([]);
    expect(fake.lookups).toEqual([]);
  });

  test('waits while a request may still send the charge', async () => {
    const { store, clock, reconcile } = setup(aReservedTransaction());
    clock.advance(30_000);

    await expect(reconcile()).resolves.toEqual({
      ok: true,
      value: aReservedTransaction(),
    });
    expect(store.calls).toEqual([]);
  });

  test('releases a reservation that was never submitted', async () => {
    const { clock, reconcile, stock } = setup(aReservedTransaction());
    clock.advance(30_001);

    await expect(reconcile()).resolves.toMatchObject({
      value: { status: 'ERROR', statusReason: 'NOT_SUBMITTED' },
    });
    expect(stock()).toBe(10);
  });

  test('leaves the release of an abandoned reservation in the trail', async () => {
    const { clock, reconcile, trail } = setup(aReservedTransaction());
    clock.advance(30_001);

    await reconcile();

    expect(trail()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'ERROR',
        reason: 'NOT_SUBMITTED',
      },
    ]);
  });

  test('leaves the approval found at the gateway in the trail, once', async () => {
    const { reconcile, trail } = setup(submitted, aCharge());

    await reconcile();
    await reconcile();

    expect(trail()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'APPROVED',
        reason: 'APPROVED',
      },
    ]);
  });

  test('does not release a reservation claimed in the meantime', async () => {
    const { store, clock, reconcile, stock } = setup(aReservedTransaction());
    store.data.transactions.set('tx-1', submitted);
    clock.advance(30_001);

    await expect(reconcile()).resolves.toEqual({ ok: true, value: submitted });
    expect(stock()).toBe(9);
  });

  test('applies the charge found by reference', async () => {
    const { store, fake, reconcile } = setup(submitted, aCharge());

    await expect(reconcile()).resolves.toMatchObject({
      value: { status: 'APPROVED' },
    });
    expect(fake.lookups).toEqual(['tx-1_ref']);
    expect(store.data.deliveries.has('tx-1')).toBe(true);
  });

  test('looks the charge up by id once it is known', async () => {
    const { fake, reconcile } = setup(
      { ...submitted, gatewayTransactionId: 'charge-1' },
      aCharge({ status: 'PENDING' }),
    );

    await expect(reconcile()).resolves.toMatchObject({
      value: { status: 'PROCESSING', gatewayTransactionId: 'charge-1' },
    });
    expect(fake.lookups).toEqual(['charge-1']);
  });

  test.each(['DECLINED', 'VOIDED', 'ERROR'] as const)(
    'returns the unit and records why when the charge is %s',
    async (status) => {
      const { reconcile, stock } = setup(submitted, aCharge({ status }));

      await expect(reconcile()).resolves.toMatchObject({
        value: { status, statusReason: status },
      });
      expect(stock()).toBe(10);
    },
  );

  test('keeps approved records for ninety days', async () => {
    const { store, reconcile } = setup(submitted, aCharge());
    const expiresAt = Date.parse('2026-04-10T12:00:00.000Z') / 1000;

    await reconcile();

    expect(store.data.transactions.get('tx-1')?.expiresAt).toBe(expiresAt);
    expect(store.data.deliveries.get('tx-1')?.expiresAt).toBe(expiresAt);
    expect(store.data.customers.get('customer-1')?.expiresAt).toBe(expiresAt);
  });

  test.each([
    ['nothing at the gateway', submitted],
    ['no reference to look up', { ...submitted, gatewayReference: undefined }],
  ])('keeps the transaction with %s', async (_, stored) => {
    const { reconcile, stock } = setup(stored);

    await expect(reconcile()).resolves.toEqual({ ok: true, value: stored });
    expect(stock()).toBe(9);
  });

  test.each([
    ['amount', { amountInCents: 1 }],
    ['currency', { currency: 'USD' }],
    ['reference', { reference: 'other_ref' }],
  ])('ignores a charge with another %s', async (_, difference) => {
    const { auditLog, reconcile, stock } = setup(
      { ...submitted, gatewayTransactionId: 'charge-1' },
      aCharge(difference),
    );

    await expect(reconcile()).resolves.toMatchObject({
      value: { status: 'PROCESSING' },
    });
    expect(auditLog.paymentMismatch).toHaveBeenCalledWith({
      transactionId: 'tx-1',
      chargeId: 'charge-1',
    });
    expect(stock()).toBe(9);
  });

  test('reports a failed gateway query without releasing', async () => {
    const { fake, reconcile, stock } = setup();
    fake.failLookups();

    await expect(reconcile()).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    expect(stock()).toBe(9);
  });

  test('reports a failed release of an abandoned reservation', async () => {
    const { store, clock, reconcile } = setup(aReservedTransaction());
    clock.advance(30_001);
    store.fail('release');

    await expect(reconcile()).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
  });

  test.each([
    ['approve', 'APPROVED'],
    ['findTransaction', 'APPROVED'],
    ['attachGatewayTransaction', 'PENDING'],
  ] as const)('reports a failure of %s', async (operation, status) => {
    const { store, reconcile } = setup(submitted, aCharge({ status }));
    store.fail(operation);

    await expect(reconcile()).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
  });
});
