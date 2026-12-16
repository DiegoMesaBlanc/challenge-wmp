import type { Delivery } from '../entities/delivery.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface DeliveryRepository {
  findById(id: string): Promise<Result<Delivery | undefined, DomainError>>;
}
