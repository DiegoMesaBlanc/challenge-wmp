import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Product } from '../../domain/entities/product.js';
import type { ProductRepository } from '../../domain/ports/product-repository.js';
import type { Result } from '../../domain/result/result.types.js';
import { requireFound } from '../services/require-found.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';

export const getProduct =
  (products: ProductRepository) =>
  async (id: string): Promise<Result<Product, DomainError>> =>
    requireFound(await products.findById(id), DOMAIN_ERROR.PRODUCT_NOT_FOUND);
