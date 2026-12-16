import type { DomainError } from '../errors/domain-error.js';
import type { Product } from '../entities/product.js';
import type { Result } from '../result/result.types.js';

export interface ProductCatalog {
  // Never overwrites, so the stock of an existing product is kept.
  addIfMissing(
    product: Product,
  ): Promise<Result<'ADDED' | 'KEPT', DomainError>>;
}
