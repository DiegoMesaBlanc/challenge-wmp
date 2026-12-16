import { describe, expect, test } from '@jest/globals';
import { toStockLevel } from './to-stock-level.js';
import type { Product } from '../entities/product.js';
import type { StockLevel } from '../entities/stock-level.js';

describe('toStockLevel', () => {
  test('maps product id to productId and stock to units', () => {
    const product: Product = {
      id: 'product-1',
      name: 'Test',
      description: 'Desc',
      priceInCents: 1000,
      currency: 'COP',
      stock: 5,
      imageUrl: 'url',
    };
    const result: StockLevel = toStockLevel(product);
    expect(result.productId).toBe('product-1');
    expect(result.units).toBe(5);
  });

  test('ignores other product properties', () => {
    const product: Product = {
      id: 'product-2',
      name: 'Test',
      description: 'Desc',
      priceInCents: 2000,
      currency: 'COP',
      stock: 10,
      imageUrl: 'url',
    };
    const result: StockLevel = toStockLevel(product);
    expect(result).toEqual({ productId: 'product-2', units: 10 });
  });
});
