import type { Product } from '../entities/product.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface ProductRepository {
  findAll(): Promise<Result<readonly Product[], DomainError>>;
  findById(id: string): Promise<Result<Product | undefined, DomainError>>;
}
