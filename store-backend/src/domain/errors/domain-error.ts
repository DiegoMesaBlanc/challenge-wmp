import type { DOMAIN_ERROR } from './domain-error-codes.js';

export type DomainErrorCode = (typeof DOMAIN_ERROR)[keyof typeof DOMAIN_ERROR];

export interface DomainError {
  readonly code: DomainErrorCode;
}
