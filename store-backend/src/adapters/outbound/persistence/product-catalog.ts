import type { ProductCatalog } from '../../../domain/ports/product-catalog.js';
import { putIf } from './conditional-write.js';
import type { PersistenceContext } from './persistence.types.js';

export const createProductCatalog = (
  context: PersistenceContext,
): ProductCatalog => ({
  addIfMissing: (product) =>
    putIf(
      context,
      {
        TableName: context.tables.products,
        Item: { ...product },
        ConditionExpression: 'attribute_not_exists(id)',
      },
      'ADDED' as const,
      'KEPT' as const,
    ),
});
