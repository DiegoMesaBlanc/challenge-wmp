import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Product } from '../../domain/entities/product.js';
import type { ProductRepository } from '../../domain/ports/product-repository.js';
import type { Result } from '../../domain/result/result.types.js';

export const listProducts =
  (products: ProductRepository) =>
  (): Promise<Result<readonly Product[], DomainError>> =>
    products.findAll();
