import type { DomainError } from '../../domain/errors/domain-error.js';
import type { StockLevel } from '../../domain/entities/stock-level.js';
import type { ProductRepository } from '../../domain/ports/product-repository.js';
import { map } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { toStockLevel } from '../../domain/rules/to-stock-level.js';
import { requireFound } from '../services/require-found.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';

export const getStock =
  (products: ProductRepository) =>
  async (productId: string): Promise<Result<StockLevel, DomainError>> =>
    map(
      requireFound(
        await products.findById(productId),
        DOMAIN_ERROR.PRODUCT_NOT_FOUND,
      ),
      toStockLevel,
    );
