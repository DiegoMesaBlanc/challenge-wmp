import {
  afterAll,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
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

  test('limits the writes of one caller and reports the first refusal once', async () => {
    const written: string[] = [];
    const write = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((chunk) => {
        written.push(String(chunk));
        return true;
      });
    const statuses: number[] = [];
    try {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        statuses.push((await request(server()).post('/transactions')).status);
      }
      await request(server())
        .post('/transactions')
        .expect(429, { error: { code: 'RATE_LIMITED' } });
    } finally {
      write.mockRestore();
    }

    expect(statuses.filter((status) => status === 400)).toHaveLength(10);
    expect(statuses.slice(10)).toEqual([429, 429]);

    // Three refusals in one window leave one entry: a whole JSON line.
    const refusals = written
      .flatMap((chunk) => chunk.split('\n'))
      .filter((line) => line.startsWith('{'))
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter(
        (entry) =>
          (entry.message as { event?: string } | undefined)?.event ===
          'rate_limited',
      );
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({
      level: 'warn',
      context: 'Audit',
      message: {
        event: 'rate_limited',
        route: expect.stringMatching(/^TransactionsController\./) as unknown,
      },
    });
    expect(Object.keys(refusals[0]?.message as object).sort()).toEqual([
      'event',
      'route',
    ]);
  });
});
