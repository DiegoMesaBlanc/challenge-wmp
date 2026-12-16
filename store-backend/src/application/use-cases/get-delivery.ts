import type { DomainError } from '../../domain/errors/domain-error.js';
import type { Delivery } from '../../domain/entities/delivery.js';
import type { DeliveryRepository } from '../../domain/ports/delivery-repository.js';
import type { Result } from '../../domain/result/result.types.js';
import { requireFound } from '../services/require-found.js';
import { DOMAIN_ERROR } from '../../domain/errors/domain-error-codes.js';

export const getDelivery =
  (deliveries: DeliveryRepository) =>
  async (id: string): Promise<Result<Delivery, DomainError>> =>
    requireFound(
      await deliveries.findById(id),
      DOMAIN_ERROR.DELIVERY_NOT_FOUND,
    );
