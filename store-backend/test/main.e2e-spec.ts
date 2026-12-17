import { describe, expect, jest, test } from '@jest/globals';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import request from 'supertest';

import { useAppEnvironment } from './support/app-env.js';

describe('main.ts entry point', () => {
  test('starts server and responds to the health endpoint', async () => {
    useAppEnvironment();
    const create = jest.spyOn(NestFactory, 'create');
    const originalPort = process.env.PORT;
    process.env.PORT = '0';

    let app: INestApplication | undefined;

    try {
      await import('../src/main.js');
      app = await (create.mock.results[0]?.value as Promise<INestApplication>);
      expect((app.getHttpServer() as Server).listening).toBe(true);
      await request(app.getHttpServer())
        .get('/health')
        .expect(200, { status: 'ok' });
    } finally {
      await app?.close();
      create.mockRestore();
      if (originalPort === undefined) {
        delete process.env.PORT;
      } else {
        process.env.PORT = originalPort;
      }
    }
  });
});
