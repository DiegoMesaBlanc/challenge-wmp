import { describe, expect, test } from '@jest/globals';

import { API_ERROR } from '../api-error/api-error-codes';
import { describeError } from './describe-error';
import { ERROR_DESCRIPTIONS } from './error-descriptions';

describe('describeError', () => {
  test('has a sentence for every code the client raises itself', () => {
    Object.values(API_ERROR).forEach((code) => {
      expect(Object.keys(ERROR_DESCRIPTIONS)).toContain(code);
    });
  });

  test.each(['OUT_OF_STOCK', 'PRODUCT_NOT_FOUND', 'GATEWAY_NOT_ALLOWED'])(
    'says that asking again will not help when the code is %s',
    (code) => {
      expect(describeError(code).retryable).toBe(false);
    },
  );

  test('lets the customer ask again after a network failure', () => {
    expect(describeError('NETWORK_ERROR')).toEqual({
      message: 'We could not reach the server. Check your connection.',
      retryable: true,
    });
  });

  test.each([undefined, 'SOMETHING_NEW', 'constructor'])(
    'uses the general sentence for %s, never the raw code',
    (code) => {
      const description = describeError(code);

      expect(description.retryable).toBe(true);
      expect(description.message).not.toContain('SOMETHING_NEW');
      expect(description.message).toBe(
        'Something went wrong on our side. Please try again.',
      );
    },
  );
});
