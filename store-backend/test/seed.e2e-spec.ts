import {
  afterAll,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';

import { useAppEnvironment } from './support/app-env.js';
import { startStubDynamo } from './support/stub-dynamo.js';
import type { StubDynamo } from './support/stub-dynamo.types.js';

const alreadyThere = {
  status: 400,
  body: {
    __type: 'com.amazonaws.dynamodb.v20120810#ConditionalCheckFailedException',
    message: 'The conditional request failed',
  },
};

describe('seed.ts entry point', () => {
  let dynamo: StubDynamo;
  const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);

  beforeAll(async () => {
    dynamo = await startStubDynamo();
    useAppEnvironment(dynamo.endpoint);
  });

  afterAll(async () => {
    log.mockRestore();
    await dynamo.close();
  });

  test('adds the products that are missing and keeps the others', async () => {
    dynamo.reply({ status: 200, body: {} }, alreadyThere, {
      status: 200,
      body: {},
    });

    await import('../src/seed.js');

    expect(dynamo.requests.map(({ operation }) => operation)).toEqual([
      'PutItem',
      'PutItem',
      'PutItem',
    ]);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('2 added, 1 kept'),
    );
    expect(process.exitCode).toBeUndefined();
  });

  test('fails with an exit status when the database refuses a product', async () => {
    jest.resetModules();
    dynamo.reply({
      status: 400,
      body: {
        __type: 'com.amazonaws.dynamodb.v20120810#ValidationException',
        message: 'bad request',
      },
    });
    const error = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    try {
      await import('../src/seed.js');

      expect(error).toHaveBeenCalledWith('Seed failed: SERVICE_BUSY');
      expect(process.exitCode).toBe(1);
    } finally {
      error.mockRestore();
      process.exitCode = undefined;
    }
  });
});
