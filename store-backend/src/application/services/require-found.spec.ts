import { describe, expect, test } from '@jest/globals';
import { requireFound } from './require-found.js';
import { err, ok } from '../../domain/result/result.js';
import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Result } from '../../domain/result/result.types.js';

describe('requireFound', () => {
  test('returns error when result is error', () => {
    const error: DomainError = { code: 'PRODUCT_NOT_FOUND' };
    const result: Result<string | undefined, DomainError> = err(error);
    expect(requireFound(result, 'TRANSACTION_NOT_FOUND')).toEqual(err(error));
  });

  test('returns error with given code when value is undefined', () => {
    const result: Result<string | undefined, DomainError> = ok(undefined);
    const expected: Result<string, DomainError> = err({
      code: 'TRANSACTION_NOT_FOUND',
    });
    expect(requireFound(result, 'TRANSACTION_NOT_FOUND')).toEqual(expected);
  });

  test('returns ok with value when result is ok with value', () => {
    const result: Result<string | undefined, DomainError> = ok('found');
    expect(requireFound(result, 'TRANSACTION_NOT_FOUND')).toEqual(ok('found'));
  });
});
