import { describe, expect, jest, test } from '@jest/globals';

import { aReservedTransaction, aTransaction } from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { getTransaction } from './get-transaction.js';
import type { ReconcileTransaction } from './reconcile-transaction.types.js';

const stored = aReservedTransaction();

const setup = () => {
  const store = createInMemoryStore({ transactions: [stored] });
  const reconcile = jest.fn<ReconcileTransaction>();

  return {
    reconcile,
    get: getTransaction({ transactions: store.transactions, reconcile }),
  };
};

describe('getTransaction', () => {
  test('returns the reconciled transaction', async () => {
    const { reconcile, get } = setup();
    const approved = aTransaction({ status: 'APPROVED' });
    reconcile.mockResolvedValue({ ok: true, value: approved });

    await expect(get('tx-1')).resolves.toEqual({ ok: true, value: approved });
    expect(reconcile).toHaveBeenCalledWith(stored);
  });

  test('returns the stored transaction when reconciling fails', async () => {
    const { reconcile, get } = setup();
    reconcile.mockResolvedValue({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });

    await expect(get('tx-1')).resolves.toEqual({ ok: true, value: stored });
  });

  test('answers not found for an unknown id', async () => {
    const { reconcile, get } = setup();

    await expect(get('unknown')).resolves.toEqual({
      ok: false,
      error: { code: 'TRANSACTION_NOT_FOUND' },
    });
    expect(reconcile).not.toHaveBeenCalled();
  });
});
