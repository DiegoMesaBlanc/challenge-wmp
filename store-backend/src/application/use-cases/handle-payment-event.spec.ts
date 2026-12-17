import { describe, expect, jest, test } from '@jest/globals';

import type { PaymentEventVerifier } from '../../domain/ports/payment-event-verifier.js';
import { aReservedTransaction } from '../../testing/fixtures.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { handlePaymentEvent } from './handle-payment-event.js';
import type { ReconcileTransaction } from './reconcile-transaction.types.js';

const stored = aReservedTransaction();

const verified = (reference: string): PaymentEventVerifier => ({
  verify: () => ({ ok: true, value: { reference } }),
});

const setup = (verifier = verified('tx-1_ref')) => {
  const store = createInMemoryStore({ transactions: [stored] });
  const reconcile = jest
    .fn<ReconcileTransaction>()
    .mockResolvedValue({ ok: true, value: stored });

  return {
    store,
    reconcile,
    handle: handlePaymentEvent({
      verifier,
      transactions: store.transactions,
      reconcile,
    }),
  };
};

const nothing = { ok: true, value: undefined };

describe('handlePaymentEvent', () => {
  test('reconciles the referenced transaction', async () => {
    const { reconcile, handle } = setup();

    await expect(handle({})).resolves.toEqual(nothing);
    expect(reconcile).toHaveBeenCalledWith(stored);
  });

  test('ignores a reference that names no transaction', async () => {
    const { store, reconcile, handle } = setup(verified('_ref'));

    await expect(handle({})).resolves.toEqual(nothing);
    expect(store.calls).not.toContain('findTransaction');
    expect(reconcile).not.toHaveBeenCalled();
  });

  test('rejects an event with an invalid signature', async () => {
    const { store, reconcile, handle } = setup({
      verify: () => ({
        ok: false,
        error: { code: 'INVALID_EVENT_SIGNATURE' },
      }),
    });

    await expect(handle({})).resolves.toEqual({
      ok: false,
      error: { code: 'INVALID_EVENT_SIGNATURE' },
    });
    expect(store.calls).toEqual([]);
    expect(reconcile).not.toHaveBeenCalled();
  });

  test.each(['unknown_ref', 'tx-1_old'])(
    'does nothing for the reference %s',
    async (reference) => {
      const { reconcile, handle } = setup(verified(reference));

      await expect(handle({})).resolves.toEqual(nothing);
      expect(reconcile).not.toHaveBeenCalled();
    },
  );

  test('reports a failed read so the event is sent again', async () => {
    const { store, reconcile, handle } = setup();
    store.fail('findTransaction');

    await expect(handle({})).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    expect(reconcile).not.toHaveBeenCalled();
  });

  test('reports a failed reconciliation so the event is sent again', async () => {
    const { reconcile, handle } = setup();
    const busy = { ok: false, error: { code: 'SERVICE_BUSY' } } as const;
    reconcile.mockResolvedValue(busy);

    await expect(handle({})).resolves.toEqual(busy);
  });
});
