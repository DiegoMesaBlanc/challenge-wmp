import { describe, expect, test } from '@jest/globals';
import { claimSubmission } from './claim-submission.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { createFakeClock } from '../../testing/fake-clock.js';
import { createFakeIds } from '../../testing/fake-ids.js';
import {
  aCustomer,
  aProduct,
  aReservedTransaction,
} from '../../testing/fixtures.js';
import type { ClaimSubmissionDependencies } from './claim-submission.types.js';

describe('claimSubmission', () => {
  test('returns SERVICE_BUSY when 8000ms passed since startedAt', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const clock = createFakeClock('2026-01-10T12:00:00.000Z');
    const ids = createFakeIds();
    const deps: ClaimSubmissionDependencies = {
      transactions: store.transactions,
      ledger: store.ledger,
      clock,
      ids,
    };
    const tx = aReservedTransaction({ id: 'tx-1' });
    const startedAt = new Date('2026-01-10T12:00:00.000Z');
    clock.advance(8000);
    const result = await claimSubmission(deps, tx, startedAt);
    expect(result).toEqual({ ok: false, error: { code: 'SERVICE_BUSY' } });
  });

  test('returns owned claim when ledger.claim returns CLAIMED', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const clock = createFakeClock();
    const ids = createFakeIds();
    const deps: ClaimSubmissionDependencies = {
      transactions: store.transactions,
      ledger: store.ledger,
      clock,
      ids,
    };
    const tx = aReservedTransaction({ id: 'tx-1' });
    const startedAt = clock.now();
    const result = await claimSubmission(deps, tx, startedAt);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.owned).toBe(true);
  });

  test('owns a claim that was written but reported a failure', async () => {
    const store = createInMemoryStore({
      transactions: [aReservedTransaction()],
    });
    store.fail('claim', { applyFirst: true });
    const clock = createFakeClock();
    const deps: ClaimSubmissionDependencies = {
      transactions: store.transactions,
      ledger: store.ledger,
      clock,
      ids: createFakeIds(),
    };
    const result = await claimSubmission(
      deps,
      aReservedTransaction(),
      clock.now(),
    );
    expect(result).toMatchObject({ ok: true, value: { owned: true } });
  });

  test('returns not owned when transaction already submitted', async () => {
    const store = createInMemoryStore({
      transactions: [
        aReservedTransaction({
          id: 'tx-1',
          submittedAt: '2026-01-10T12:00:00.000Z',
        }),
      ],
    });
    const clock = createFakeClock();
    const ids = createFakeIds();
    const deps: ClaimSubmissionDependencies = {
      transactions: store.transactions,
      ledger: store.ledger,
      clock,
      ids,
    };
    const tx = aReservedTransaction({ id: 'tx-1' });
    const startedAt = clock.now();
    const result = await claimSubmission(deps, tx, startedAt);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.owned).toBe(false);
  });

  test('reports a reservation released while it was being claimed', async () => {
    const reserved = aReservedTransaction();
    const store = createInMemoryStore({
      products: [aProduct()],
      customers: [aCustomer()],
      transactions: [reserved],
    });
    const clock = createFakeClock();
    const result = await claimSubmission(
      {
        transactions: store.transactions,
        ledger: {
          ...store.ledger,
          claim: async (input) => {
            await store.ledger.release({
              transaction: reserved,
              status: 'ERROR',
              statusReason: 'NOT_SUBMITTED',
              updatedAt: clock.now().toISOString(),
              expiresAt: 1,
              onlyIfUnclaimed: true,
            });
            return store.ledger.claim(input);
          },
        },
        clock,
        ids: createFakeIds(),
      },
      reserved,
      clock.now(),
    );

    expect(result).toMatchObject({
      ok: true,
      value: { owned: false, transaction: { status: 'ERROR' } },
    });
  });
});
