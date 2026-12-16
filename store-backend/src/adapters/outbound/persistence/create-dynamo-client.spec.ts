import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { GetCommand } from '@aws-sdk/lib-dynamodb';

import { startStubDynamo } from '../../../../test/support/stub-dynamo.js';
import type { StubDynamo } from '../../../../test/support/stub-dynamo.types.js';
import {
  fakeTimers,
  untilReceived,
} from '../../../../test/support/stub-waits.js';
import { createDynamoClient } from './create-dynamo-client.js';

describe('createDynamoClient', () => {
  let stub: StubDynamo | undefined;

  afterEach(async () => {
    jest.useRealTimers();
    await stub?.close();
  });

  test('gives each attempt 1.5 seconds and tries twice', async () => {
    stub = await startStubDynamo();
    // The stub never resolves either attempt.
    stub.reply('hang', 'hang');
    const client = createDynamoClient({
      region: 'local',
      endpoint: stub.endpoint,
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    });
    fakeTimers();

    const failure = client
      .send(new GetCommand({ TableName: 'products', Key: { id: 'x' } }))
      .catch((error: unknown) => error);
    await untilReceived(stub, 1);
    await jest.advanceTimersByTimeAsync(1500);
    // Past the retry delay, and still inside the limits of the second attempt.
    await jest.advanceTimersByTimeAsync(500);
    await untilReceived(stub, 2);
    await jest.advanceTimersByTimeAsync(1500);

    await expect(failure).resolves.toMatchObject({ name: 'TimeoutError' });
    expect(stub.requests).toHaveLength(2);
    client.destroy();
  });

  // A connection that never opens cannot be staged on loopback, so this one
  // checks what the handler received.
  test('hands the limits of one attempt to the HTTP handler', async () => {
    stub = await startStubDynamo();
    const client = createDynamoClient({
      region: 'local',
      endpoint: stub.endpoint,
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    });

    await client.send(
      new GetCommand({ TableName: 'products', Key: { id: 'x' } }),
    );

    expect(client.config.requestHandler).toHaveProperty('config');
    expect(client.config.requestHandler).toMatchObject({
      config: {
        connectionTimeout: 1000,
        requestTimeout: 1500,
        throwOnRequestTimeout: true,
      },
    });
    client.destroy();
  });
});
