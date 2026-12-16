import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  PutCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import type {
  PutCommandInput,
  UpdateCommandInput,
} from '@aws-sdk/lib-dynamodb';

import type { DomainError } from '../../../domain/errors/domain-error.js';
import type { Result } from '../../../domain/result/result.types.js';
import type { PersistenceContext, TransactItem } from './persistence.types.js';
import { runBounded } from './run-bounded.js';

const unlessConditionFailed = async <T, F>(
  write: Promise<unknown>,
  written: T,
  refused: F,
): Promise<T | F> => {
  try {
    await write;
    return written;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return refused;
    throw error;
  }
};

export const updateIf = <T, F>(
  context: PersistenceContext,
  input: UpdateCommandInput,
  written: T,
  refused: F,
): Promise<Result<T | F, DomainError>> =>
  runBounded(context, (signal) =>
    unlessConditionFailed(
      context.client.send(new UpdateCommand(input), { abortSignal: signal }),
      written,
      refused,
    ),
  );

export const putIf = <T, F>(
  context: PersistenceContext,
  input: PutCommandInput,
  written: T,
  refused: F,
): Promise<Result<T | F, DomainError>> =>
  runBounded(context, (signal) =>
    unlessConditionFailed(
      context.client.send(new PutCommand(input), { abortSignal: signal }),
      written,
      refused,
    ),
  );

// One flag per item, true when the condition of that item did not hold.
const failedConditions = (error: unknown): readonly boolean[] =>
  error instanceof TransactionCanceledException
    ? (error.CancellationReasons ?? []).map(
        (reason) => reason.Code === 'ConditionalCheckFailed',
      )
    : [];

export const writeAll = <T, F>(
  context: PersistenceContext,
  items: TransactItem[],
  written: T,
  refused: (failed: readonly boolean[]) => F | undefined,
): Promise<Result<T | F, DomainError>> =>
  runBounded(context, async (signal) => {
    try {
      await context.client.send(
        new TransactWriteCommand({ TransactItems: items }),
        { abortSignal: signal },
      );
      return written;
    } catch (error) {
      const outcome = refused(failedConditions(error));
      if (outcome === undefined) throw error;
      return outcome;
    }
  });
