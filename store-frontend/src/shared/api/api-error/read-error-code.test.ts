import { describe, expect, test } from '@jest/globals';

import { ApiError } from './api-error';
import { readErrorCode } from './read-error-code';

describe('readErrorCode', () => {
  test('returns the code of an ApiError', () => {
    expect(readErrorCode(new ApiError('OUT_OF_STOCK', 409))).toBe(
      'OUT_OF_STOCK',
    );
  });

  test.each([
    ['a plain error', new Error('boom')],
    ['a text', 'boom'],
    ['null', null],
    ['undefined', undefined],
  ])('returns the unknown code for %s', (_, error) => {
    expect(readErrorCode(error)).toBe('UNKNOWN_ERROR');
  });
});
