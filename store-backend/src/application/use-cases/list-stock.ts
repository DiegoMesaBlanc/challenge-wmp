import type { DomainError } from '../../domain/errors/domain-error.js';
import type { StockLevel } from '../../domain/entities/stock-level.js';
import type { ProductRepository } from '../../domain/ports/product-repository.js';
import { map } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';
import { toStockLevel } from '../../domain/rules/to-stock-level.js';

export const listStock =
  (products: ProductRepository) =>
  async (): Promise<Result<readonly StockLevel[], DomainError>> =>
    map(await products.findAll(), (list) => list.map(toStockLevel));
