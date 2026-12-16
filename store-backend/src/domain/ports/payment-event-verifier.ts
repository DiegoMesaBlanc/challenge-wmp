import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface PaymentEvent {
  readonly reference: string;
}

export interface PaymentEventVerifier {
  verify(payload: unknown): Result<PaymentEvent, DomainError>;
}
