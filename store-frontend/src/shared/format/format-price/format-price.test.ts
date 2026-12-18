import { describe, expect, test } from '@jest/globals';

import { formatPrice } from './format-price';

describe('formatPrice', () => {
  test('turns cents into whole pesos with the currency code', () => {
    expect(formatPrice(18_990_000, 'COP')).toMatch(/^COP\s189,900$/);
  });

  test('writes zero', () => {
    expect(formatPrice(0, 'COP')).toMatch(/^COP\s0$/);
  });
});
