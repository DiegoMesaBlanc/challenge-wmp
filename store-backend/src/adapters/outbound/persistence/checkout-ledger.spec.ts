import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { createStubContext } from '../../../../test/support/stub-context.js';
import type { StubContext } from '../../../../test/support/stub-context.types.js';
import {
  cancelled,
  conditionFailed,
  serverError,
} from '../../../../test/support/stub-replies.js';
import {
  aCustomer,
  aReservedTransaction,
  aTransaction,
} from '../../../testing/fixtures.js';
import { createCheckoutLedger } from './checkout-ledger.js';
import { createProductCatalog } from './product-catalog.js';

const now = '2026-01-10T12:00:00.000Z';
const busy = { ok: false, error: { code: 'SERVICE_BUSY' } };
const reservation = {
  transactionId: 'tx-1',
  productId: 'product-1',
  customerId: 'customer-1',
  gatewayReference: 'tx-1_ref',
  reservedAt: now,
};

describe('DynamoDB checkout ledger', () => {
  let stubbed: StubContext;

  beforeEach(async () => {
    stubbed = await createStubContext();
  });

  afterEach(async () => {
    await stubbed.close();
  });

  const ledger = () => createCheckoutLedger(stubbed.context);

  test.each([
    [
      ['ConditionalCheckFailed', 'None', 'None'],
      { ok: true, value: 'NOT_PENDING' },
    ],
    [
      ['None', 'ConditionalCheckFailed', 'None'],
      { ok: true, value: 'OUT_OF_STOCK' },
    ],
    [['None', 'None', 'ConditionalCheckFailed'], busy],
    [['TransactionConflict', 'None', 'None'], busy],
  ])('maps a reservation cancelled with %j', async (codes, result) => {
    stubbed.stub.reply(cancelled(...codes));

    await expect(ledger().reserve(reservation)).resolves.toEqual(result);
  });

  test('retries a reservation with the same idempotency token', async () => {
    stubbed.stub.reply(serverError);

    await expect(ledger().reserve(reservation)).resolves.toEqual({
      ok: true,
      value: 'RESERVED',
    });
    const tokens = stubbed.stub.requests.map(
      ({ body }) => body.ClientRequestToken,
    );
    expect(tokens).toHaveLength(2);
    expect(tokens[0]).toEqual(expect.any(String));
    expect(tokens[1]).toBe(tokens[0]);
  });

  test('reports an existing transaction id', async () => {
    stubbed.stub.reply(cancelled('ConditionalCheckFailed', 'None'));

    await expect(
      ledger().createPending({
        transaction: aTransaction(),
        customer: aCustomer(),
      }),
    ).resolves.toEqual({ ok: true, value: 'ALREADY_EXISTS' });
  });

  test.each([
    [
      'claim',
      () =>
        ledger().claim({
          transactionId: 'tx-1',
          submitClaimId: 'claim-1',
          submittedAt: now,
        }),
      'NOT_CLAIMABLE',
    ],
    [
      'attach',
      () =>
        ledger().attachGatewayTransaction({
          transactionId: 'tx-1',
          gatewayTransactionId: 'charge-1',
          updatedAt: now,
        }),
      'NOT_PROCESSING',
    ],
    [
      'product seed',
      () =>
        createProductCatalog(stubbed.context).addIfMissing({
          id: 'product-1',
          name: 'Product',
          description: 'Product',
          priceInCents: 100,
          currency: 'COP',
          stock: 1,
          imageUrl: '/product.svg',
        }),
      'KEPT',
    ],
  ])('answers a refused %s as a value', async (_, write, value) => {
    stubbed.stub.reply(conditionFailed);

    await expect(write()).resolves.toEqual({ ok: true, value });
    expect(stubbed.failures).toEqual([]);
  });

  test('reports a refused release as not applied', async () => {
    stubbed.stub.reply(cancelled('ConditionalCheckFailed', 'None', 'None'));

    await expect(
      ledger().release({
        transaction: aReservedTransaction(),
        status: 'ERROR',
        statusReason: 'ERROR',
        updatedAt: now,
        expiresAt: 1,
        onlyIfUnclaimed: false,
      }),
    ).resolves.toEqual({ ok: true, value: 'NOT_APPLIED' });
  });

  test('reports a refused approval as not applied', async () => {
    stubbed.stub.reply(cancelled('ConditionalCheckFailed', 'None', 'None'));
    const transaction = aReservedTransaction();

    await expect(
      ledger().approve({
        transaction,
        delivery: {
          ...transaction.deliveryAddress,
          id: transaction.id,
          transactionId: transaction.id,
          customerId: transaction.customerId,
          productId: transaction.productId,
          status: 'ASSIGNED',
          createdAt: now,
          expiresAt: 1,
        },
        updatedAt: now,
        expiresAt: 1,
      }),
    ).resolves.toEqual({ ok: true, value: 'NOT_APPLIED' });
  });
});
