import { afterEach, describe, expect, jest, test } from '@jest/globals';
import type { SSMClient } from '@aws-sdk/client-ssm';

import { startStubDynamo } from '../../../test/support/stub-dynamo.js';
import type { StubDynamo } from '../../../test/support/stub-dynamo.types.js';
import {
  fakeTimers,
  nextEvent,
  untilReceived,
} from '../../../test/support/stub-waits.js';
import { createSsmClient, loadSecrets } from './load-secrets.js';

const path = '/store-test/payment/';
const secrets = {
  PAYMENT_PRIVATE_KEY: 'private-key',
  PAYMENT_EVENTS_SECRET: 'events-secret',
  PAYMENT_INTEGRITY_SECRET: 'integrity-secret',
};
const loaded = {
  privateKey: 'private-key',
  eventsSecret: 'events-secret',
  integritySecret: 'integrity-secret',
};
const parameters = Object.entries(secrets).map(([name, value]) => ({
  Name: `${path}${name}`,
  Value: value,
}));

describe('loadSecrets', () => {
  let stub: StubDynamo | undefined;
  let ssm: SSMClient | undefined;

  const start = async (requestHandler?: {
    connectionTimeout: number;
    requestTimeout: number;
  }) => {
    stub = await startStubDynamo();
    ssm = createSsmClient({
      region: 'local',
      endpoint: stub.endpoint,
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
      requestHandler,
    });
    return { stub, ssm };
  };

  afterEach(async () => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    ssm?.destroy();
    await stub?.close();
  });

  test('reads the environment when there is no parameter path', async () => {
    const { stub, ssm } = await start();

    await expect(loadSecrets(undefined, secrets, ssm)).resolves.toEqual(loaded);
    expect(stub.requests).toHaveLength(0);
  });

  test('names the variables that are missing', async () => {
    const { ssm } = await start();

    await expect(
      loadSecrets(undefined, { PAYMENT_PRIVATE_KEY: 'private-key' }, ssm),
    ).rejects.toMatchObject({
      settings: ['PAYMENT_EVENTS_SECRET', 'PAYMENT_INTEGRITY_SECRET'],
    });
  });

  test.each([
    ['a line break inside', 'private-first\nprivate-second'],
    ['a trailing line break', 'private-key\n'],
    ['a space', 'private key'],
    ['a typographic quote', '\u201cprivate-key\u201d'],
  ])('refuses a secret with %s', async (_, value) => {
    const { ssm } = await start();

    await expect(
      loadSecrets(undefined, { ...secrets, PAYMENT_PRIVATE_KEY: value }, ssm),
    ).rejects.toMatchObject({
      message: 'Invalid settings: PAYMENT_PRIVATE_KEY',
    });
  });

  test('reads the three parameters decrypted', async () => {
    const { stub, ssm } = await start();
    stub.reply({ status: 200, body: { Parameters: parameters } });

    await expect(loadSecrets(path, {}, ssm)).resolves.toEqual(loaded);
    expect(stub.requests).toEqual([
      {
        operation: 'GetParameters',
        body: {
          Names: Object.keys(secrets).map((name) => `${path}${name}`),
          WithDecryption: true,
        },
      },
    ]);
  });

  test('names every variable when the reply has no parameters', async () => {
    const { stub, ssm } = await start();
    stub.reply({ status: 200, body: {} });

    await expect(loadSecrets(path, secrets, ssm)).rejects.toMatchObject({
      settings: Object.keys(secrets),
    });
  });

  test('clears the deadline once the parameters arrive', async () => {
    const { stub, ssm } = await start();
    stub.reply({ status: 200, body: { Parameters: parameters } });
    const started = jest.spyOn(globalThis, 'setTimeout');
    const cleared = jest.spyOn(globalThis, 'clearTimeout');

    await loadSecrets(path, {}, ssm);

    const index = started.mock.calls.findIndex(([, ms]) => ms === 4000);
    expect(cleared).toHaveBeenCalledWith(
      started.mock.results[index]?.value as NodeJS.Timeout,
    );
  });

  test('never falls back to the environment for a missing parameter', async () => {
    const { stub, ssm } = await start();
    stub.reply({
      status: 200,
      body: { Parameters: parameters.slice(1) },
    });

    await expect(loadSecrets(path, secrets, ssm)).rejects.toMatchObject({
      settings: ['PAYMENT_PRIVATE_KEY'],
    });
  });

  test('reports a refused request by the error name only', async () => {
    const { stub, ssm } = await start();
    stub.reply({
      status: 400,
      body: { __type: 'AccessDeniedException', message: 'arn:aws:ssm:x' },
    });

    await expect(loadSecrets(path, {}, ssm)).rejects.toMatchObject({
      message: 'Invalid settings: PAYMENT_SECRETS_PATH (AccessDeniedException)',
    });
  });

  test('gives each attempt 1.5 seconds and tries twice', async () => {
    const { stub, ssm } = await start();
    // The stub never resolves either attempt.
    stub.reply('hang', 'hang');
    fakeTimers();

    const failure = loadSecrets(path, {}, ssm).catch((error: unknown) => error);
    await untilReceived(stub, 1);
    await jest.advanceTimersByTimeAsync(1500);
    // Past the retry delay, and still inside the limits of the second attempt.
    await jest.advanceTimersByTimeAsync(500);
    await untilReceived(stub, 2);
    await jest.advanceTimersByTimeAsync(1500);

    await expect(failure).resolves.toMatchObject({
      message: 'Invalid settings: PAYMENT_SECRETS_PATH (TimeoutError)',
    });
    expect(stub.requests).toHaveLength(2);
  });

  // A connection that never opens cannot be staged on loopback, so this one
  // checks what the handler received.
  test('hands the limits of one attempt to the HTTP handler', async () => {
    const { stub, ssm } = await start();
    stub.reply({ status: 200, body: { Parameters: parameters } });

    await loadSecrets(path, {}, ssm);

    expect(ssm.config.requestHandler).toMatchObject({
      config: {
        connectionTimeout: 1000,
        requestTimeout: 1500,
        throwOnRequestTimeout: true,
      },
    });
  });

  test('gives the whole request 4 seconds', async () => {
    // Attempt limits out of the way, so only the deadline can end the call.
    const { stub, ssm } = await start({
      connectionTimeout: 60_000,
      requestTimeout: 60_000,
    });
    // The stub never resolves the request.
    stub.reply('hang');
    fakeTimers();

    let settled = false;
    const call = loadSecrets(path, {}, ssm)
      .catch((error: unknown) => error)
      .finally(() => (settled = true));
    while (stub.requests.length === 0) await nextEvent();
    await jest.advanceTimersByTimeAsync(3999);
    await nextEvent();
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    await expect(call).resolves.toMatchObject({
      name: 'ConfigError',
      message: 'Invalid settings: PAYMENT_SECRETS_PATH (AbortError)',
    });
    expect(stub.requests).toHaveLength(1);
  });
});
