import { describe, expect, test } from '@jest/globals';
import { releaseReservation } from './release-reservation.js';
import { createInMemoryStore } from '../../testing/in-memory-store.js';
import { createFakeClock } from '../../testing/fake-clock.js';
import {
  aCustomer,
  aProduct,
  aReservedTransaction,
} from '../../testing/fixtures.js';
import type { ReleaseReservationDependencies } from './release-reservation.types.js';

describe('releaseReservation', () => {
  test('calls ledger.release with clock.now and finalExpiry', async () => {
    const store = createInMemoryStore({
      products: [aProduct()],
      customers: [aCustomer()],
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const clock = createFakeClock('2026-01-10T12:00:00.000Z');
    const deps: ReleaseReservationDependencies = {
      ledger: store.ledger,
      clock,
    };
    const release = {
      transaction: aReservedTransaction(),
      status: 'ERROR' as const,
      statusReason: 'NOT_SUBMITTED' as const,
      onlyIfUnclaimed: false,
    };
    await releaseReservation(deps, release);
    expect(store.data.transactions.get('tx-1')).toMatchObject({
      status: 'ERROR',
      updatedAt: '2026-01-10T12:00:00.000Z',
      expiresAt: Date.parse('2026-04-10T12:00:00.000Z') / 1000,
    });
  });

  test('returns ok(undefined) when ledger.release succeeds', async () => {
    const store = createInMemoryStore({
      products: [aProduct()],
      customers: [aCustomer()],
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    const clock = createFakeClock();
    const deps: ReleaseReservationDependencies = {
      ledger: store.ledger,
      clock,
    };
    const release = {
      transaction: aReservedTransaction(),
      status: 'ERROR' as const,
      statusReason: 'NOT_SUBMITTED' as const,
      onlyIfUnclaimed: false,
    };
    const result = await releaseReservation(deps, release);
    expect(result).toEqual({ ok: true, value: undefined });
  });

  test('returns error when ledger.release fails', async () => {
    const store = createInMemoryStore({
      products: [aProduct()],
      customers: [aCustomer()],
      transactions: [aReservedTransaction({ id: 'tx-1' })],
    });
    store.fail('release');
    const clock = createFakeClock();
    const deps: ReleaseReservationDependencies = {
      ledger: store.ledger,
      clock,
    };
    const release = {
      transaction: aReservedTransaction(),
      status: 'ERROR' as const,
      statusReason: 'NOT_SUBMITTED' as const,
      onlyIfUnclaimed: false,
    };
    const result = await releaseReservation(deps, release);
    expect(result).toEqual({ ok: false, error: { code: 'SERVICE_BUSY' } });
  });
});
