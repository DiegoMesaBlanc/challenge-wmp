import { describe, expect, test } from '@jest/globals';
import { buildGatewayReference } from './gateway-reference.js';

describe('gateway-reference', () => {
  test('buildGatewayReference joins with underscore', () => {
    expect(buildGatewayReference('tx-1', 'ref')).toBe('tx-1_ref');
  });
});
