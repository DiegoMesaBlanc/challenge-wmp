import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import type { PersistenceContext } from './persistence.types.js';
import type { Product } from '../../../domain/entities/product.js';
import type { ProductRepository } from '../../../domain/ports/product-repository.js';
import { runBounded } from './run-bounded.js';
import { createRecordRepository } from './record-repository.js';

export const createProductRepository = (
  context: PersistenceContext,
): ProductRepository => {
  const recordRepo = createRecordRepository<Product>(
    context,
    context.tables.products,
  );

  const scanAll = async (
    signal: AbortSignal,
    exclusiveStartKey?: Record<string, unknown>,
  ): Promise<readonly Product[]> => {
    const response = await context.client.send(
      new ScanCommand({
        TableName: context.tables.products,
        ConsistentRead: true,
        ExclusiveStartKey: exclusiveStartKey,
      }),
      { abortSignal: signal },
    );

    const items = (response.Items ?? []) as Product[];
    if (response.LastEvaluatedKey) {
      const nextItems = await scanAll(signal, response.LastEvaluatedKey);
      return [...items, ...nextItems];
    }
    return items;
  };

  return {
    findById: recordRepo.findById,
    findAll: () => runBounded(context, (signal) => scanAll(signal)),
  };
};
