import { describe, expect, test } from '@jest/globals';

import { formatCardNumber, formatExpiry } from './format-card-input';

describe('formatCardNumber', () => {
  test.each([
    ['', ''],
    ['4', '4'],
    ['4242', '4242'],
    ['42424', '4242 4'],
    ['4242424242424242', '4242 4242 4242 4242'],
    ['4242-4242 4242.4242', '4242 4242 4242 4242'],
    ['abc4242', '4242'],
    ['42424242424242424242424', '4242 4242 4242 4242 424'],
  ])('shows %p as %p', (typed, shown) => {
    expect(formatCardNumber(typed)).toBe(shown);
  });
});

describe('formatExpiry', () => {
  test.each([
    ['', ''],
    ['0', '0'],
    ['08', '08'],
    ['083', '08/3'],
    ['08/30', '08/30'],
    ['08/3', '08/3'],
    ['08/', '08'],
    ['0830999', '08/30'],
    ['ab', ''],
  ])('shows %p as %p', (typed, shown) => {
    expect(formatExpiry(typed)).toBe(shown);
  });
});
