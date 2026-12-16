import type { DomainError } from '../errors/domain-error.js';
import type { Product } from '../entities/product.js';
import type { Result } from '../result/result.types.js';
import type { CATALOG_RESULT } from './catalog-results.js';

export interface ProductCatalog {
  // Never overwrites, so the stock of an existing product is kept.
  addIfMissing(
    product: Product,
  ): Promise<
    Result<(typeof CATALOG_RESULT)[keyof typeof CATALOG_RESULT], DomainError>
  >;
}
