import type { DynamoDBServiceException } from '@aws-sdk/client-dynamodb';
import type {
  PersistenceContext,
  PersistenceFailure,
} from './persistence.types.js';
import type { Result } from '../../../domain/result/result.types.js';
import type { DomainError } from '../../../domain/errors/domain-error.js';
import { DOMAIN_ERROR } from '../../../domain/errors/domain-error-codes.js';

// The message and the raw response can carry the data of the request.
const toFailure = (error: unknown): PersistenceFailure => {
  const { name, $metadata } = Object(
    error,
  ) as Partial<DynamoDBServiceException>;
  return {
    name: name ?? 'UnknownError',
    httpStatusCode: $metadata?.httpStatusCode,
    requestId: $metadata?.requestId,
  };
};

const DEADLINE_MS = 4000;

export const runBounded = async <T>(
  context: PersistenceContext,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<Result<T, DomainError>> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEADLINE_MS);

  try {
    const value = await operation(controller.signal);
    return { ok: true, value };
  } catch (error) {
    context.reportFailure(toFailure(error));
    return { ok: false, error: { code: DOMAIN_ERROR.SERVICE_BUSY } };
  } finally {
    clearTimeout(timeoutId);
  }
};
