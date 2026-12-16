import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';

import { createStubContext } from '../../../../test/support/stub-context.js';
import type { StubContext } from '../../../../test/support/stub-context.types.js';
import { serverError } from '../../../../test/support/stub-replies.js';
import { putIf, updateIf, writeAll } from './conditional-write.js';

const busy = { ok: false, error: { code: 'SERVICE_BUSY' } };
const item = { TableName: 'products', Key: { id: 'x' } };

describe('conditional writes', () => {
  let stubbed: StubContext;

  beforeEach(async () => {
    stubbed = await createStubContext();
  });

  afterEach(async () => {
    await stubbed.close();
  });

  test.each([
    ['update', () => updateIf(stubbed.context, item, 'WRITTEN', 'REFUSED')],
    [
      'put',
      () =>
        putIf(
          stubbed.context,
          { TableName: 'products', Item: { id: 'x' } },
          'WRITTEN',
          'REFUSED',
        ),
    ],
    [
      'transaction',
      () =>
        writeAll(
          stubbed.context,
          [{ Delete: item }],
          'WRITTEN',
          () => undefined,
        ),
    ],
  ])('reports a failed %s as busy, never as refused', async (_, write) => {
    stubbed.stub.reply(serverError, serverError);

    await expect(write()).resolves.toEqual(busy);
    expect(stubbed.failures).toHaveLength(1);
  });
});
