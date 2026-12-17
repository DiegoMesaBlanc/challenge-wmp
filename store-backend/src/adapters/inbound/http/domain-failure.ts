import type { DomainErrorCode } from '../../../domain/errors/domain-error.js';

// Carries a use case error to the error filter.
export class DomainFailure extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode) {
    super(code);
    this.name = 'DomainFailure';
    this.code = code;
  }
}
