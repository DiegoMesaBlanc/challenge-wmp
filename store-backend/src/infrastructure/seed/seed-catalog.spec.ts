import { describe, expect, test } from '@jest/globals';

import { SEED_CATALOG } from './seed-catalog.js';

describe('seed catalog', () => {
  test('lists distinct products with whole prices and stock', () => {
    const ids = SEED_CATALOG.map(({ id }) => id);

    expect(new Set(ids).size).toBe(SEED_CATALOG.length);
    for (const { priceInCents, stock } of SEED_CATALOG) {
      expect(Number.isInteger(priceInCents) && priceInCents > 0).toBe(true);
      expect(Number.isInteger(stock) && stock > 0).toBe(true);
    }
  });
});
