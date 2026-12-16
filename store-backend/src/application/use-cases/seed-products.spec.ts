import { describe, expect, test } from '@jest/globals';

import type { ProductCatalog } from '../../domain/ports/product-catalog.js';
import { err, ok } from '../../domain/result/result.js';
import { aProduct } from '../../testing/fixtures.js';
import { seedProducts } from './seed-products.js';

const products = [aProduct({ id: 'a' }), aProduct({ id: 'b' })];

describe('seedProducts', () => {
  test('counts added and kept products', async () => {
    const catalog: ProductCatalog = {
      addIfMissing: async ({ id }) => ok(id === 'a' ? 'ADDED' : 'KEPT'),
    };

    await expect(seedProducts(catalog)(products)).resolves.toEqual({
      ok: true,
      value: { added: 1, kept: 1 },
    });
  });

  test('stops at the first failed write', async () => {
    const written: string[] = [];
    const catalog: ProductCatalog = {
      addIfMissing: async ({ id }) => {
        written.push(id);
        return err({ code: 'SERVICE_BUSY' });
      },
    };

    await expect(seedProducts(catalog)(products)).resolves.toEqual({
      ok: false,
      error: { code: 'SERVICE_BUSY' },
    });
    expect(written).toEqual(['a']);
  });
});
