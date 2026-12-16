import type {
  DomainError,
  DomainErrorCode,
} from '../../domain/errors/domain-error.js';
import { err, ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';

export const requireFound = <T>(
  result: Result<T | undefined, DomainError>,
  code: DomainErrorCode,
): Result<T, DomainError> => {
  if (!result.ok) return err(result.error);
  return result.value === undefined ? err({ code }) : ok(result.value);
};
