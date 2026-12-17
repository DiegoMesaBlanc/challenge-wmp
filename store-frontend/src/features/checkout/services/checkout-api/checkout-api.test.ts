import { describe, expect, jest, test } from '@jest/globals';

import type { HttpClient } from '../../../../shared/api/http-client/http-client.types';
import { createCheckoutApi } from './checkout-api';

const config = {
  fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  currency: 'COP',
  paymentApiUrl: 'https://gateway.example.com/v1',
  publicKey: 'pub_test_key',
};

const transaction = {
  id: 'tx-1',
  status: 'PENDING',
  productId: 'sport-watch',
  quantity: 1,
  amounts: {
    productInCents: 18_990_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 20_290_000,
    currency: 'COP',
  },
  customerId: 'c-1',
  createdAt: '2026-12-17T10:00:00.000Z',
  updatedAt: '2026-12-17T10:00:00.000Z',
};

const order = {
  transactionId: 'tx-1',
  productId: 'sport-watch',
  customer: {
    fullName: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '3001234567',
  },
  delivery: {
    address: 'Calle 1 # 2-3',
    city: 'Bogota',
    region: 'Cundinamarca',
  },
};

const payment = {
  cardToken: 'tok_1',
  acceptanceToken: 'acc_1',
  personalDataToken: 'acc_2',
  installments: 1,
};

const clientAnswering = (answer: unknown) => {
  const get = jest.fn<HttpClient['get']>(async () => answer);
  const post = jest.fn<HttpClient['post']>(async () => answer);
  return { client: { get, post }, get, post };
};

describe('createCheckoutApi', () => {
  test('reads the checkout settings', async () => {
    const { client, get } = clientAnswering(config);

    await expect(createCheckoutApi(client).getConfig()).resolves.toEqual(
      config,
    );
    expect(get).toHaveBeenCalledWith(['checkout', 'config']);
  });

  test('creates a transaction from the order', async () => {
    const { client, post } = clientAnswering(transaction);

    const created = await createCheckoutApi(client).createTransaction(order);

    expect(post).toHaveBeenCalledWith(['transactions'], order);
    expect(created).toMatchObject({ id: 'tx-1', status: 'PENDING' });
    expect(created.deliveryId).toBeUndefined();
  });

  test('sends the payment tokens to the transaction payment path', async () => {
    const { client, post } = clientAnswering({
      ...transaction,
      status: 'APPROVED',
      deliveryId: 'tx-1',
    });

    const paid = await createCheckoutApi(client).pay('tx-1', payment);

    expect(post).toHaveBeenCalledWith(
      ['transactions', 'tx-1', 'payment'],
      payment,
    );
    expect(paid).toMatchObject({ status: 'APPROVED', deliveryId: 'tx-1' });
  });

  test('reads a transaction and its reason when it did not go through', async () => {
    const { client, get } = clientAnswering({
      ...transaction,
      status: 'DECLINED',
      statusReason: 'DECLINED',
    });

    const read = await createCheckoutApi(client).getTransaction('tx-1');

    expect(get).toHaveBeenCalledWith(['transactions', 'tx-1']);
    expect(read).toMatchObject({
      status: 'DECLINED',
      statusReason: 'DECLINED',
    });
  });

  test.each([
    ['an unknown status', { ...transaction, status: 'DONE' }],
    [
      'a total that is not a number',
      {
        ...transaction,
        amounts: { ...transaction.amounts, totalInCents: '1' },
      },
    ],
    ['no amounts', { ...transaction, amounts: undefined }],
    ['no id', { ...transaction, id: undefined }],
    ['an answer that is not an object', null],
  ])('rejects a transaction with %s', async (_, answer) => {
    const { client } = clientAnswering(answer);

    await expect(
      createCheckoutApi(client).getTransaction('tx-1'),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  test('rejects settings with a fee that is not a number', async () => {
    const { client } = clientAnswering({
      ...config,
      fees: { baseFeeInCents: 'a', deliveryFeeInCents: 1 },
    });

    await expect(createCheckoutApi(client).getConfig()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });
});
