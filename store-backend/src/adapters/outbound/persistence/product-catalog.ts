import type { ProductCatalog } from '../../../domain/ports/product-catalog.js';
import { putIf } from './conditional-write.js';
import type { PersistenceContext } from './persistence.types.js';
import { CATALOG_RESULT } from '../../../domain/ports/catalog-results.js';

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
      CATALOG_RESULT.ADDED,
      CATALOG_RESULT.KEPT,
    ),
});
