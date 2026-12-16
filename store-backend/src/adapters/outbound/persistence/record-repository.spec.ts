import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { createStubContext } from '../../../../test/support/stub-context.js';
import type { StubContext } from '../../../../test/support/stub-context.types.js';
import { serverError } from '../../../../test/support/stub-replies.js';
import { createProductRepository } from './product-repository.js';
import { createRecordRepository } from './record-repository.js';

describe('record repositories', () => {
  let stubbed: StubContext;

  beforeEach(async () => {
    stubbed = await createStubContext();
  });

  afterEach(async () => {
    await stubbed.close();
  });

  const records = () =>
    createRecordRepository<{ id: string }>(stubbed.context, 'customers');

  test('reads one record with a consistent read', async () => {
    stubbed.stub.reply({ status: 200, body: { Item: { id: { S: 'x' } } } });

    await expect(records().findById('x')).resolves.toEqual({
      ok: true,
      value: { id: 'x' },
    });
    expect(stubbed.stub.requests).toEqual([
      {
        operation: 'GetItem',
        body: {
          TableName: 'customers',
          Key: { id: { S: 'x' } },
          ConsistentRead: true,
        },
      },
    ]);
  });

  test('answers undefined for a missing record', async () => {
    await expect(records().findById('x')).resolves.toEqual({
      ok: true,
      value: undefined,
    });
  });

  test('lists every page of products', async () => {
    stubbed.stub.reply(
      {
        status: 200,
        body: {
          Items: [{ id: { S: 'a' } }],
          LastEvaluatedKey: { id: { S: 'a' } },
        },
      },
      { status: 200, body: { Items: [{ id: { S: 'b' } }] } },
    );

    await expect(
      createProductRepository(stubbed.context).findAll(),
    ).resolves.toEqual({ ok: true, value: [{ id: 'a' }, { id: 'b' }] });
    expect(stubbed.stub.requests.map(({ body }) => body)).toEqual([
      { TableName: 'products', ConsistentRead: true },
      {
        TableName: 'products',
        ConsistentRead: true,
        ExclusiveStartKey: { id: { S: 'a' } },
      },
    ]);
  });

  test('retries once and then reports the failure', async () => {
    stubbed.stub.reply(serverError, serverError);

    await expect(records().findById('x')).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    expect(stubbed.stub.requests).toHaveLength(2);
    expect(stubbed.failures).toHaveLength(1);
  });
});
