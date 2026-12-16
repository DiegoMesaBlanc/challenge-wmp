import { describe, expect, test } from '@jest/globals';
import { computeAmounts } from './compute-amounts.js';
import type { Fees } from '../entities/fees.js';
import type { Amounts } from '../entities/amounts.js';

describe('computeAmounts', () => {
  test('computes correct amounts with given fees', () => {
    const fees: Fees = { baseFeeInCents: 300000, deliveryFeeInCents: 1000000 };
    const result: Amounts = computeAmounts(8990000, 1, fees);
    expect(result.productInCents).toBe(8990000);
    expect(result.baseFeeInCents).toBe(300000);
    expect(result.deliveryFeeInCents).toBe(1000000);
    expect(result.totalInCents).toBe(10290000);
    expect(result.currency).toBe('COP');
  });

  test('handles different quantities', () => {
    const fees: Fees = { baseFeeInCents: 300000, deliveryFeeInCents: 1000000 };
    const result: Amounts = computeAmounts(5000000, 3, fees);
    expect(result.productInCents).toBe(15000000);
    expect(result.totalInCents).toBe(16300000);
  });

  test('currency is always COP', () => {
    const fees: Fees = { baseFeeInCents: 0, deliveryFeeInCents: 0 };
    const result: Amounts = computeAmounts(1000, 1, fees);
    expect(result.currency).toBe('COP');
  });
});
