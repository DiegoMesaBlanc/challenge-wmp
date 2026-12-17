import { describe, expect, test } from '@jest/globals';

import { DOMAIN_ERROR } from '../../../domain/errors/domain-error-codes.js';
import { err, ok } from '../../../domain/result/result.js';
import { DomainFailure } from './domain-failure.js';
import { unwrap } from './unwrap.js';

describe('unwrap', () => {
  test('returns the value of a success', () => {
    expect(unwrap(ok(7))).toBe(7);
  });

  test('throws the code of a failure', () => {
    const failed = () => unwrap(err({ code: DOMAIN_ERROR.PRODUCT_NOT_FOUND }));

    expect(failed).toThrow(DomainFailure);
    expect(failed).toThrow('PRODUCT_NOT_FOUND');
  });
});
