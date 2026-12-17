import { createProductCatalog } from './adapters/outbound/persistence/product-catalog.js';
import { seedProducts } from './application/use-cases/seed-products.js';
import { loadConfig } from './infrastructure/config/load-config.js';
import { createPersistence } from './infrastructure/create-persistence.js';
import { SEED_CATALOG } from './infrastructure/seed/seed-catalog.js';

// Adds the test products that are missing and leaves the others as they are.
const run = async (): Promise<void> => {
  const config = loadConfig(process.env);
  const catalog = createProductCatalog(createPersistence(config));

  const result = await seedProducts(catalog)(SEED_CATALOG);
  if (!result.ok) {
    console.error(`Seed failed: ${result.error.code}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `Seed done in ${config.tables.products}: ${result.value.added} added, ${result.value.kept} kept.`,
  );
};

await run();
