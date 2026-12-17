import type { DomainError } from '../../../domain/errors/domain-error.js';
import type { Result } from '../../../domain/result/result.types.js';
import { DomainFailure } from './domain-failure.js';

export const unwrap = <T>(result: Result<T, DomainError>): T => {
  if (result.ok) return result.value;
  throw new DomainFailure(result.error.code);
};
