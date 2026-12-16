import { describe, expect, test } from '@jest/globals';
import {
  buildGatewayReference,
  transactionIdFromReference,
} from './gateway-reference.js';

describe('gateway-reference', () => {
  test('buildGatewayReference joins with underscore', () => {
    expect(buildGatewayReference('tx-1', 'ref')).toBe('tx-1_ref');
  });

  test('transactionIdFromReference extracts first part before underscore', () => {
    expect(transactionIdFromReference('tx-1_ref')).toBe('tx-1');
  });

  test('handles reference with no underscore', () => {
    expect(transactionIdFromReference('tx-1')).toBe('tx-1');
  });

  test('handles reference with multiple underscores', () => {
    expect(transactionIdFromReference('tx-1_ref_extra')).toBe('tx-1');
  });
});
