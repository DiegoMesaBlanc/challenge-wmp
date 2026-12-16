import { GetCommand } from '@aws-sdk/lib-dynamodb';
import type { PersistenceContext } from './persistence.types.js';
import type { Result } from '../../../domain/result/result.types.js';
import type { DomainError } from '../../../domain/errors/domain-error.js';
import { runBounded } from './run-bounded.js';

export const createRecordRepository = <T>(
  context: PersistenceContext,
  table: string,
) => ({
  findById: (id: string): Promise<Result<T | undefined, DomainError>> =>
    runBounded(context, (signal) =>
      context.client
        .send(
          new GetCommand({
            TableName: table,
            Key: { id },
            ConsistentRead: true,
          }),
          { abortSignal: signal },
        )
        .then((response) => response.Item as T | undefined),
    ),
});
