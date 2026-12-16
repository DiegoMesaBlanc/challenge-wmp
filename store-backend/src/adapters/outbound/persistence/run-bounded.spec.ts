import { afterEach, describe, expect, jest, test } from '@jest/globals';

import { createStubContext } from '../../../../test/support/stub-context.js';
import type { StubContext } from '../../../../test/support/stub-context.types.js';
import {
  fakeTimers,
  nextEvent,
  untilReceived,
} from '../../../../test/support/stub-waits.js';
import {
  aCustomer,
  aProduct,
  aTransaction,
} from '../../../testing/fixtures.js';
import { createCheckoutLedger } from './checkout-ledger.js';
import type { PersistenceContext } from './persistence.types.js';
import { createProductCatalog } from './product-catalog.js';
import { createProductRepository } from './product-repository.js';
import { createRecordRepository } from './record-repository.js';
import { runBounded } from './run-bounded.js';

describe('runBounded', () => {
  let stubbed: StubContext | undefined;

  afterEach(async () => {
    jest.useRealTimers();
    await stubbed?.close();
  });

  test.each([
    [
      'a read by id',
      (context: PersistenceContext) =>
        createRecordRepository(context, 'products').findById('x'),
    ],
    [
      'a product scan',
      (context: PersistenceContext) =>
        createProductRepository(context).findAll(),
    ],
    [
      'a conditional update',
      (context: PersistenceContext) =>
        createCheckoutLedger(context).claim({
          transactionId: 'x',
          submitClaimId: 'c',
          submittedAt: '2026-01-10T12:00:00.000Z',
        }),
    ],
    [
      'a conditional put',
      (context: PersistenceContext) =>
        createProductCatalog(context).addIfMissing(aProduct()),
    ],
    [
      'a transaction write',
      (context: PersistenceContext) =>
        createCheckoutLedger(context).createPending({
          transaction: aTransaction(),
          customer: aCustomer(),
        }),
    ],
  ])('ends %s after 4 seconds', async (_, send) => {
    // The stub never resolves and the attempt limits are out of the way, so
    // only the deadline can end the call.
    stubbed = await createStubContext({
      connectionTimeout: 60_000,
      requestTimeout: 60_000,
    });
    const { context, stub, failures } = stubbed;
    stub.reply('hang');
    fakeTimers();

    let settled = false;
    const call = send(context).finally(() => (settled = true));
    await untilReceived(stub, 1);
    await jest.advanceTimersByTimeAsync(3999);
    await nextEvent();
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    await expect(call).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    expect(stub.requests).toHaveLength(1);
    expect(failures).toHaveLength(1);
  });

  test.each([
    [
      'an SDK error',
      Object.assign(new SyntaxError('Unexpected token in ana@example.com'), {
        $metadata: { httpStatusCode: 200, requestId: 'request-1' },
      }),
      { name: 'SyntaxError', httpStatusCode: 200, requestId: 'request-1' },
    ],
    ['nothing', undefined, { name: 'UnknownError' }],
  ])(
    'reports %s without its message or response',
    async (_, thrown, reported) => {
      stubbed = await createStubContext();
      const { context, failures } = stubbed;

      await runBounded(context, () => Promise.reject(thrown));

      expect(failures).toStrictEqual([expect.objectContaining(reported)]);
      expect(JSON.stringify(failures)).not.toContain('example.com');
      expect(failures[0]).not.toHaveProperty('message');
    },
  );
});
