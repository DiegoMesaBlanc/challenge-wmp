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

  test.each([
    ['NETWORK_ERROR', true],
    ['REQUEST_TIMEOUT', true],
    ['INVALID_RESPONSE', true],
    ['SERVICE_BUSY', true],
    ['RATE_LIMITED', true],
    ['VALIDATION_FAILED', true],
    ['INTERNAL_ERROR', true],
    ['UNKNOWN_ERROR', true],
    ['GATEWAY_REJECTED', true],
    ['OUT_OF_STOCK', false],
    ['PRODUCT_NOT_FOUND', false],
    ['GATEWAY_NOT_ALLOWED', false],
    ['CUSTOMER_NOT_FOUND', false],
    ['DELIVERY_NOT_FOUND', false],
    ['ROUTE_NOT_FOUND', false],
    ['TRANSACTION_NOT_FOUND', false],
    ['IDEMPOTENCY_CONFLICT', false],
  ])(
    'knows whether asking again can help when the code is %s',
    (code, retryable) => {
      expect(Object.keys(ERROR_DESCRIPTIONS)).toContain(code);
      expect(describeError(code).retryable).toBe(retryable);
    },
  );

  test('has no code that the list above leaves out', () => {
    expect(Object.keys(ERROR_DESCRIPTIONS)).toHaveLength(17);
  });

  test('does not blame the server when the gateway refuses the card', () => {
    const description = describeError('GATEWAY_REJECTED');

    expect(description.retryable).toBe(true);
    expect(description.message).toContain('card');
    expect(description.message).not.toContain('our side');
  });

  test('lets the customer ask again after a network failure', () => {
    expect(describeError('NETWORK_ERROR')).toEqual({
      message: 'We could not reach the server. Check your connection.',
      retryable: true,
    });
  });

  test.each([undefined, 'UNPLANNED', 'constructor'])(
    'uses the general sentence for %s, never the raw code',
    (code) => {
      const description = describeError(code);

      expect(description.retryable).toBe(true);
      expect(description.message).not.toContain('UNPLANNED');
      expect(description.message).toBe(
        'Something went wrong on our side. Please try again.',
      );
    },
  );
});
