import type { ProductCatalog } from '../../domain/ports/product-catalog.js';
import { ok } from '../../domain/result/result.js';
import type { SeedProducts, SeedSummary } from './seed-products.types.js';
import { CATALOG_RESULT } from '../../domain/ports/catalog-results.js';

export const seedProducts =
  (catalog: ProductCatalog): SeedProducts =>
  async (products) => {
    let summary: SeedSummary = { added: 0, kept: 0 };

    // One at a time, to stay inside the provisioned write capacity.
    for (const product of products) {
      const written = await catalog.addIfMissing(product);
      if (!written.ok) return written;

      summary =
        written.value === CATALOG_RESULT.ADDED
          ? { ...summary, added: summary.added + 1 }
          : { ...summary, kept: summary.kept + 1 };
    }

    return ok(summary);
  };
