import { describe, expect, jest, test } from '@jest/globals';

import type { AuditLog } from '../../domain/ports/audit-log.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import { ok } from '../../domain/result/result.js';
import {
  aCustomer,
  aProduct,
  aReservedTransaction,
  aTransaction,
} from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import type { StoreSeed } from '../../testing/in-memory-store.types.js';
import { auditedCheckoutLedger } from './audited-checkout-ledger.js';

const setup = (seed: StoreSeed = {}) => {
  const store = createInMemoryStore({
    products: [aProduct({ stock: 1 })],
    customers: [aCustomer()],
    ...seed,
  });
  const auditLog = { transition: jest.fn<AuditLog['transition']>() };

  return {
    store,
    auditLog,
    ledger: auditedCheckoutLedger(store.ledger, auditLog),
    entries: () => auditLog.transition.mock.calls.map(([entry]) => entry),
  };
};

const reserveInput = {
  transactionId: 'tx-1',
  productId: 'product-1',
  customerId: 'customer-1',
  gatewayReference: 'tx-1_ref',
  reservedAt: '2026-01-10T12:00:00.000Z',
};

const releaseInput = {
  transaction: aReservedTransaction(),
  status: 'DECLINED',
  statusReason: 'DECLINED',
  updatedAt: '2026-01-10T12:05:00.000Z',
  expiresAt: 1,
  onlyIfUnclaimed: false,
} as const;

describe('auditedCheckoutLedger', () => {
  test('records a creation with no earlier status, only when it was created', async () => {
    const { ledger, entries } = setup({ customers: [] });
    const input = { transaction: aTransaction(), customer: aCustomer() };

    await expect(ledger.createPending(input)).resolves.toEqual(ok('CREATED'));
    await expect(ledger.createPending(input)).resolves.toEqual(
      ok('ALREADY_EXISTS'),
    );

    expect(entries()).toEqual([
      {
        transactionId: 'tx-1',
        from: null,
        to: 'PENDING',
        reason: 'CREATED',
      },
    ]);
  });

  test('records a reservation, and not a refused or an out of stock one', async () => {
    const { ledger, entries } = setup({ transactions: [aTransaction()] });

    await expect(ledger.reserve(reserveInput)).resolves.toEqual(ok('RESERVED'));
    await expect(ledger.reserve(reserveInput)).resolves.toEqual(
      ok('NOT_PENDING'),
    );
    const none = setup({
      products: [aProduct({ stock: 0 })],
      transactions: [aTransaction()],
    });
    await expect(none.ledger.reserve(reserveInput)).resolves.toEqual(
      ok('OUT_OF_STOCK'),
    );

    expect(entries()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PENDING',
        to: 'PROCESSING',
        reason: 'STOCK_RESERVED',
      },
    ]);
    expect(none.entries()).toEqual([]);
  });

  test('records the claim of the submission once', async () => {
    const { ledger, entries } = setup({
      transactions: [aReservedTransaction()],
    });
    const input = {
      transactionId: 'tx-1',
      submitClaimId: 'claim-1',
      submittedAt: '2026-01-10T12:01:00.000Z',
    };

    await expect(ledger.claim(input)).resolves.toEqual(ok('CLAIMED'));
    await expect(ledger.claim(input)).resolves.toEqual(ok('NOT_CLAIMABLE'));

    expect(entries()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'PROCESSING',
        reason: 'SUBMISSION_CLAIMED',
      },
    ]);
  });

  test('records a release with the status and the reason it was given', async () => {
    const { ledger, entries } = setup({
      transactions: [aReservedTransaction()],
    });

    await expect(ledger.release(releaseInput)).resolves.toEqual(ok('RELEASED'));
    await expect(ledger.release(releaseInput)).resolves.toEqual(
      ok('NOT_APPLIED'),
    );

    expect(entries()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'DECLINED',
        reason: 'DECLINED',
      },
    ]);
  });

  test('records an approval, and not one that was not applied', async () => {
    const { ledger, entries } = setup({
      transactions: [aReservedTransaction()],
    });
    const input = {
      transaction: aReservedTransaction(),
      delivery: { id: 'tx-1' },
      updatedAt: '2026-01-10T12:05:00.000Z',
      expiresAt: 1,
    } as unknown as Parameters<CheckoutLedger['approve']>[0];

    await expect(ledger.approve(input)).resolves.toEqual(ok('APPROVED'));
    await expect(ledger.approve(input)).resolves.toEqual(ok('NOT_APPLIED'));

    expect(entries()).toEqual([
      {
        transactionId: 'tx-1',
        from: 'PROCESSING',
        to: 'APPROVED',
        reason: 'APPROVED',
      },
    ]);
  });

  test('leaves the attach of a gateway id out of the trail', async () => {
    const { ledger, entries } = setup({
      transactions: [aReservedTransaction()],
    });

    await expect(
      ledger.attachGatewayTransaction({
        transactionId: 'tx-1',
        gatewayTransactionId: 'charge-1',
        updatedAt: '2026-01-10T12:02:00.000Z',
      }),
    ).resolves.toEqual(ok('SAVED'));

    expect(entries()).toEqual([]);
  });

  test('records nothing for a write the ledger reported as failed, even if it landed', async () => {
    const { ledger, store, entries } = setup({
      transactions: [aTransaction()],
    });
    store.fail('reserve', { applyFirst: true });

    await expect(ledger.reserve(reserveInput)).resolves.toMatchObject({
      ok: false,
    });

    expect(store.data.transactions.get('tx-1')?.status).toBe('PROCESSING');
    expect(entries()).toEqual([]);
  });

  test('returns the very result the ledger gave', async () => {
    const result = ok('RESERVED' as const);
    const inner = {
      reserve: jest.fn<CheckoutLedger['reserve']>(async () => result),
    } as unknown as CheckoutLedger;
    const ledger = auditedCheckoutLedger(inner, {
      transition: () => undefined,
    });

    await expect(ledger.reserve(reserveInput)).resolves.toBe(result);
  });

  test('lets a rejection of the ledger through untouched', async () => {
    const inner = {
      reserve: async () => {
        throw new Error('ledger down');
      },
    } as unknown as CheckoutLedger;
    const auditLog = { transition: jest.fn<AuditLog['transition']>() };

    await expect(
      auditedCheckoutLedger(inner, auditLog).reserve(reserveInput),
    ).rejects.toThrow('ledger down');
    expect(auditLog.transition).not.toHaveBeenCalled();
  });
});
