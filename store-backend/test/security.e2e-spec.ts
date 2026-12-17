import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';

import { configureApp } from '../src/adapters/inbound/http/configure-app.js';
import { AppModule } from '../src/app.module.js';
import { useAppEnvironment } from './support/app-env.js';
import { startStubDynamo } from './support/stub-dynamo.js';
import type { StubDynamo } from './support/stub-dynamo.types.js';

const ALLOWED = 'https://shop.example.com';

describe('Public URL protection (e2e)', () => {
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
    configureApp(app, [ALLOWED]);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await dynamo.close();
  });

  test('sends the security headers', async () => {
    const response = await request(server()).get('/health').expect(200);

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  test('lets the shop origin call the API', async () => {
    const response = await request(server())
      .options('/transactions')
      .set('Origin', ALLOWED)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe(ALLOWED);
  });

  test.each(['https://evil.example.com', 'null'])(
    'gives no CORS permission to %s',
    async (origin) => {
      const response = await request(server())
        .get('/health')
        .set('Origin', origin)
        .expect(200);

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    },
  );

  test('limits the writes of one caller but never the gateway events', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 12; attempt += 1) {
      statuses.push((await request(server()).post('/transactions')).status);
    }

    expect(statuses.filter((status) => status === 400)).toHaveLength(10);
    expect(statuses.slice(10)).toEqual([429, 429]);
    await request(server())
      .post('/transactions')
      .expect(429, { error: { code: 'RATE_LIMITED' } });

    for (let attempt = 0; attempt < 12; attempt += 1) {
      await request(server()).post('/webhooks/payment-events').expect(401);
    }
  });
});
