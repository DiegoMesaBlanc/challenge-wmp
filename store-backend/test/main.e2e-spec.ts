import { describe, expect, jest, test } from '@jest/globals';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import request from 'supertest';

describe('main.ts entry point', () => {
  test('starts server and responds to root endpoint', async () => {
    const create = jest.spyOn(NestFactory, 'create');
    const originalPort = process.env.PORT;
    process.env.PORT = '0';

    let app: INestApplication | undefined;

    try {
      await import('../src/main.js');
      app = await (create.mock.results[0]?.value as Promise<INestApplication>);
      expect((app.getHttpServer() as Server).listening).toBe(true);
      await request(app.getHttpServer())
        .get('/')
        .expect(200)
        .expect('Hello World!');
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
