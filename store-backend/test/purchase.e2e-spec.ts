import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { useAppEnvironment } from './support/app-env.js';
import { startStubDynamo } from './support/stub-dynamo.js';
import type { StubDynamo } from './support/stub-dynamo.types.js';

const ID = '3f1b8c52-7d1e-4a52-9a53-0d4c1f6a7e10';

const order = {
  transactionId: ID,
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
const card = {
  cardToken: 'tok_test_1',
  acceptanceToken: 'acc_test_1',
  personalDataToken: 'per_test_1',
  installments: 1,
};

const submitted = (status: string) => ({
  status: 200,
  body: {
    Item: {
      id: { S: ID },
      status: { S: status },
      productId: { S: 'sport-watch' },
      quantity: { N: '1' },
      amounts: { M: {} },
      customerId: { S: 'c1' },
      deliveryAddress: { M: {} },
      gatewayReference: { S: `${ID}_ref` },
      submittedAt: { S: '2026-01-01T00:00:01.000Z' },
      createdAt: { S: 'then' },
      updatedAt: { S: 'now' },
    },
  },
});

describe('Purchase endpoints (e2e)', () => {
  let dynamo: StubDynamo;
  let app: INestApplication;
  const server = () => app.getHttpServer() as Server;

  beforeAll(async () => {
    dynamo = await startStubDynamo();
    useAppEnvironment(dynamo.endpoint);
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await dynamo.close();
  });

  test.each([
    ['an amount sent by the browser', { ...order, totalInCents: 1 }],
    [
      'an unknown field in the customer',
      { ...order, customer: { ...order.customer, role: 'admin' } },
    ],
    [
      'a malformed email',
      { ...order, customer: { ...order.customer, email: 'nope' } },
    ],
    ['an id that is not a UUID', { ...order, transactionId: 'abc' }],
    ['no body', undefined],
  ])('rejects an order with %s before any database call', async (_, body) => {
    const before = dynamo.requests.length;

    await request(server())
      .post('/transactions')
      .send(body)
      .expect(400, { error: { code: 'VALIDATION_FAILED' } });

    expect(dynamo.requests).toHaveLength(before);
  });

  test('answers 404 for an order of an unknown product', async () => {
    await request(server())
      .post('/transactions')
      .send(order)
      .expect(404, { error: { code: 'PRODUCT_NOT_FOUND' } });
  });

  test.each([
    ['a card token with spaces', { ...card, cardToken: 'tok 1' }],
    ['a status sent by the browser', { ...card, status: 'APPROVED' }],
    ['zero installments', { ...card, installments: 0 }],
  ])('rejects a payment with %s before any database call', async (_, body) => {
    const before = dynamo.requests.length;

    await request(server())
      .post(`/transactions/${ID}/payment`)
      .send(body)
      .expect(400, { error: { code: 'VALIDATION_FAILED' } });

    expect(dynamo.requests).toHaveLength(before);
  });

  test('answers 202 while the gateway has not settled the payment', async () => {
    dynamo.reply(submitted('PROCESSING'));

    const response = await request(server())
      .post(`/transactions/${ID}/payment`)
      .send(card)
      .expect(202);

    expect(response.body).toMatchObject({ id: ID, status: 'PROCESSING' });
  });

  test('answers 200 with the final result of a settled payment', async () => {
    dynamo.reply(submitted('APPROVED'));

    const response = await request(server())
      .post(`/transactions/${ID}/payment`)
      .send(card)
      .expect(200);

    expect(response.body).toMatchObject({ status: 'APPROVED', deliveryId: ID });
  });
});
