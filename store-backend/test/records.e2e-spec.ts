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

const toAttribute = (value: unknown): unknown => {
  if (typeof value === 'string') return { S: value };
  if (typeof value === 'number') return { N: String(value) };
  return {
    M: Object.fromEntries(
      Object.entries(value as object).map(([key, inner]) => [
        key,
        toAttribute(inner),
      ]),
    ),
  };
};
const stored = (record: object) => ({
  status: 200,
  body: { Item: (toAttribute(record) as { M: object }).M },
});

describe('Record endpoints (e2e)', () => {
  let dynamo: StubDynamo;
  let app: INestApplication;
  const get = (path: string) =>
    request(app.getHttpServer() as Server).get(path);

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

  test('returns an approved transaction without internal fields', async () => {
    dynamo.reply(
      stored({
        id: ID,
        status: 'APPROVED',
        productId: 'sport-watch',
        quantity: 1,
        amounts: { totalInCents: 100, currency: 'COP' },
        customerId: 'c1',
        deliveryAddress: { address: 'Calle 1', city: 'Bogota', region: 'DC' },
        gatewayReference: `${ID}_secret`,
        submitClaimId: 'claim',
        createdAt: 'then',
        updatedAt: 'now',
        expiresAt: 1_800_000_000,
      }),
    );

    await get(`/transactions/${ID}`).expect(200, {
      id: ID,
      status: 'APPROVED',
      productId: 'sport-watch',
      quantity: 1,
      amounts: { totalInCents: 100, currency: 'COP' },
      customerId: 'c1',
      deliveryId: ID,
      createdAt: 'then',
      updatedAt: 'now',
    });
  });

  test('returns a customer and a delivery with masked data', async () => {
    dynamo.reply(
      stored({
        id: ID,
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '3001234567',
        createdAt: 'then',
      }),
      stored({
        id: ID,
        transactionId: ID,
        customerId: 'c1',
        productId: 'sport-watch',
        address: 'Calle 1 # 2-3',
        city: 'Bogota',
        region: 'DC',
        status: 'ASSIGNED',
        createdAt: 'then',
      }),
    );

    await get(`/customers/${ID}`).expect(200, {
      id: ID,
      fullName: 'A*** L***',
      email: 'a***@example.com',
      phone: '***4567',
      createdAt: 'then',
    });
    await get(`/deliveries/${ID}`).expect(200, {
      id: ID,
      transactionId: ID,
      productId: 'sport-watch',
      address: 'Cal***',
      city: 'Bogota',
      region: 'DC',
      status: 'ASSIGNED',
      createdAt: 'then',
    });
  });

  test.each([
    ['transactions', 'TRANSACTION_NOT_FOUND'],
    ['customers', 'CUSTOMER_NOT_FOUND'],
    ['deliveries', 'DELIVERY_NOT_FOUND'],
  ])('answers 404 for an unknown record in %s', async (path, code) => {
    await get(`/${path}/${ID}`).expect(404, { error: { code } });
  });

  test.each(['transactions', 'customers', 'deliveries'])(
    'rejects an id that is not a UUID in %s before reading',
    async (path) => {
      const before = dynamo.requests.length;

      await get(`/${path}/not-a-uuid`).expect(400, {
        error: { code: 'VALIDATION_FAILED' },
      });

      expect(dynamo.requests).toHaveLength(before);
    },
  );
});
