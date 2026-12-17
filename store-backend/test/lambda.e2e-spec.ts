import { describe, expect, jest, test } from '@jest/globals';
import { NestFactory } from '@nestjs/core';
import type { Context } from 'aws-lambda';

import { AppModule } from '../src/app.module.js';
import { handler } from '../src/lambda.js';
import { useAppEnvironment } from './support/app-env.js';

const event = {
  version: '2.0',
  rawPath: '/health',
  rawQueryString: '',
  headers: { host: 'localhost' },
  requestContext: {
    http: { method: 'GET', path: '/health', sourceIp: '127.0.0.1' },
  },
  isBase64Encoded: false,
};

const invoke = async () =>
  handler(event, {} as Context, () => undefined) as Promise<unknown>;

describe('Lambda handler (e2e)', () => {
  test('retries a failed start and shares one start between requests', async () => {
    useAppEnvironment();
    const create = jest.spyOn(NestFactory, 'create');
    create.mockRejectedValueOnce(new Error('start failed'));

    await expect(invoke()).rejects.toThrow('start failed');
    const responses = await Promise.all([invoke(), invoke()]);

    for (const response of responses) {
      expect(response).toMatchObject({
        statusCode: 200,
        body: '{"status":"ok"}',
        // Set by the shared app setup, which the handler must apply too.
        headers: expect.objectContaining({
          'x-content-type-options': 'nosniff',
        }),
      });
    }
    expect(create).toHaveBeenCalledTimes(2);
    // Without this option a failed start would exit the process.
    expect(create.mock.lastCall).toEqual([AppModule, { abortOnError: false }]);
    create.mockRestore();
  });
});
