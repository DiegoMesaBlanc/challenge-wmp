import { describe, expect, test } from '@jest/globals';
import { readTransaction } from './read-transaction.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { aTransaction } from '../../testing/fixtures.js';

describe('readTransaction', () => {
  test('returns transaction when found', async () => {
    const store = createInMemoryStore({
      transactions: [aTransaction({ id: 'tx-1' })],
    });
    const result = await readTransaction(store.transactions, 'tx-1');
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.id).toBe('tx-1');
  });

  test('returns TRANSACTION_NOT_FOUND when not found', async () => {
    const store = createInMemoryStore();
    const result = await readTransaction(store.transactions, 'missing');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('TRANSACTION_NOT_FOUND');
  });

  test('returns error when repository returns error', async () => {
    const store = createInMemoryStore();
    store.fail('findTransaction');
    const result = await readTransaction(store.transactions, 'tx-1');
    expect(result).toEqual({ ok: false, error: { code: 'SERVICE_BUSY' } });
  });
});
