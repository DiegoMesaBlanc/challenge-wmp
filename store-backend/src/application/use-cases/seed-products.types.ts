import type { Product } from '../../domain/entities/product.js';
import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Result } from '../../domain/result/result.types.js';

export interface SeedSummary {
  readonly added: number;
  readonly kept: number;
}

export type SeedProducts = (
  products: readonly Product[],
) => Promise<Result<SeedSummary, DomainError>>;
