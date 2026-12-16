import type { Customer } from '../entities/customer.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface CustomerRepository {
  findById(id: string): Promise<Result<Customer | undefined, DomainError>>;
}
