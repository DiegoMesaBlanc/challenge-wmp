import { describe, expect, test } from '@jest/globals';

import { detectCardBrand } from './detect-card-brand';

describe('detectCardBrand', () => {
  test.each([
    ['4', 'visa'],
    ['4242 4242 4242 4242', 'visa'],
    ['51', 'mastercard'],
    ['5555-5555-5555-4444', 'mastercard'],
    ['2221', 'mastercard'],
    ['2720 0000', 'mastercard'],
  ])('recognizes %s as %s', (typed, brand) => {
    expect(detectCardBrand(typed)).toBe(brand);
  });

  test.each([
    [''],
    ['abc'],
    ['5'],
    ['56'],
    ['50'],
    ['222'],
    ['2220'],
    ['2721'],
    ['3782 822463 10005'],
    ['6011'],
  ])('recognizes nothing in %p', (typed) => {
    expect(detectCardBrand(typed)).toBeUndefined();
  });
});
