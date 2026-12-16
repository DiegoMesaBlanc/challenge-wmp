import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Customer } from '../../domain/entities/customer.js';
import type { CustomerRepository } from '../../domain/ports/customer-repository.js';
import type { Result } from '../../domain/result/result.types.js';
import { requireFound } from '../services/require-found.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';

export const getCustomer =
  (customers: CustomerRepository) =>
  async (id: string): Promise<Result<Customer, DomainError>> =>
    requireFound(await customers.findById(id), DOMAIN_ERROR.CUSTOMER_NOT_FOUND);
