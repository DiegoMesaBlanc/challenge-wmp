import { describe, expect, test } from '@jest/globals';
import { isFinalStatus } from './is-final-status.js';

describe('isFinalStatus', () => {
  test('returns false for PENDING', () => {
    expect(isFinalStatus('PENDING')).toBe(false);
  });

  test('returns false for PROCESSING', () => {
    expect(isFinalStatus('PROCESSING')).toBe(false);
  });

  test('returns true for APPROVED', () => {
    expect(isFinalStatus('APPROVED')).toBe(true);
  });

  test('returns true for DECLINED and VOIDED', () => {
    expect(isFinalStatus('DECLINED')).toBe(true);
    expect(isFinalStatus('VOIDED')).toBe(true);
  });

  test('returns true for ERROR', () => {
    expect(isFinalStatus('ERROR')).toBe(true);
  });
});
