import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';

import { AppModule } from '../src/app.module.js';
import { useAppEnvironment } from './support/app-env.js';
import { startStubDynamo } from './support/stub-dynamo.js';
import type { StubDynamo } from './support/stub-dynamo.types.js';

const product = {
  id: 'sport-watch',
  name: 'Sport watch',
  description: 'Water resistant.',
  priceInCents: 19_990_000,
  currency: 'COP',
  stock: 3,
  imageUrl: '/images/sport-watch.svg',
};

const item = Object.fromEntries(
  Object.entries(product).map(([name, value]) => [
    name,
    typeof value === 'number' ? { N: String(value) } : { S: value },
  ]),
);

const found = { status: 200, body: { Item: item } };
const listed = { status: 200, body: { Items: [item] } };

describe('Catalog endpoints (e2e)', () => {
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

  test('reports health without touching the database', async () => {
    const before = dynamo.requests.length;

    await get('/health').expect(200, { status: 'ok' });

    expect(dynamo.requests).toHaveLength(before);
  });

  test('lists the products and their stock', async () => {
    dynamo.reply(listed, listed);

    await get('/products').expect(200, [product]);
    await get('/stock').expect(200, [{ productId: 'sport-watch', units: 3 }]);
  });

  test('returns one product and its stock by id', async () => {
    dynamo.reply(found, found);

    await get('/products/sport-watch').expect(200, product);
    await get('/stock/sport-watch').expect(200, {
      productId: 'sport-watch',
      units: 3,
    });
    expect(dynamo.requests.at(-1)).toMatchObject({
      operation: 'GetItem',
      body: { TableName: 'products', Key: { id: { S: 'sport-watch' } } },
    });
  });

  test.each(['/products/unknown', '/stock/unknown'])(
    'answers 404 for %s',
    async (path) => {
      await get(path).expect(404, { error: { code: 'PRODUCT_NOT_FOUND' } });
    },
  );

  test.each([
    '/products/Sport_Watch',
    '/products/-watch',
    `/stock/${'a'.repeat(65)}`,
  ])('rejects %s before reading', async (path) => {
    const before = dynamo.requests.length;

    await get(path).expect(400, { error: { code: 'VALIDATION_FAILED' } });

    expect(dynamo.requests).toHaveLength(before);
  });

  test('returns what the checkout needs and no secret', async () => {
    await get('/checkout/config').expect(200, {
      fees: { baseFeeInCents: 250_000, deliveryFeeInCents: 500_000 },
      currency: 'COP',
      paymentApiUrl: 'https://gateway.example.com/v1',
      publicKey: 'pub_test_placeholder',
    });
  });

  test('answers 404 with a code for an unknown route', async () => {
    await get('/').expect(404, { error: { code: 'ROUTE_NOT_FOUND' } });
  });

  test('answers 503 when the database refuses', async () => {
    dynamo.reply({ status: 400, body: { __type: 'ValidationException' } });

    await get('/products').expect(503, { error: { code: 'SERVICE_BUSY' } });
  });
});
