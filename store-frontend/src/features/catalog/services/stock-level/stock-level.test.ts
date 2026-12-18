import { describe, expect, test } from '@jest/globals';

import { stockLevel } from './stock-level';

describe('stockLevel', () => {
  test.each([
    [-1, 'out'],
    [0, 'out'],
    [1, 'low'],
    [3, 'low'],
    [4, 'ok'],
    [10, 'ok'],
  ])('%i units is %s', (stock, level) => {
    expect(stockLevel(stock)).toBe(level);
  });
});
