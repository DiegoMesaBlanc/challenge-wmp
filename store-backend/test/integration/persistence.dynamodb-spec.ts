import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { afterAll, describe, expect, test } from '@jest/globals';

import { createProductCatalog } from '../../src/adapters/outbound/persistence/product-catalog.js';
import { createProductRepository } from '../../src/adapters/outbound/persistence/product-repository.js';
import { createRecordRepository } from '../../src/adapters/outbound/persistence/record-repository.js';
import { seedProducts } from '../../src/application/use-cases/seed-products.js';
import { SEED_CATALOG } from '../../src/infrastructure/seed/seed-catalog.js';
import { createLocalTables } from '../support/local-tables.js';

describe('persistence on DynamoDB Local', () => {
  const local = createLocalTables();

  afterAll(local.close);

  test('seeds twice without resetting the stock', async () => {
    const context = await local.create();
    const seed = seedProducts(createProductCatalog(context));
    const products = createProductRepository(context);
    const [sold] = SEED_CATALOG;

    await expect(seed(SEED_CATALOG)).resolves.toEqual({
      ok: true,
      value: { added: 3, kept: 0 },
    });
    // A purchase changes the stock between the two runs.
    await context.client.send(
      new PutCommand({
        TableName: context.tables.products,
        Item: { ...sold!, stock: 0 },
      }),
    );
    await expect(seed([{ ...sold!, stock: 99 }])).resolves.toEqual({
      ok: true,
      value: { added: 0, kept: 1 },
    });

    await expect(products.findById(sold!.id)).resolves.toEqual({
      ok: true,
      value: { ...sold, stock: 0 },
    });
    const listed = await products.findAll();
    expect(listed.ok && listed.value).toHaveLength(3);
    expect(local.failures).toEqual([]);
  });

  test('answers undefined for an unknown id', async () => {
    const context = await local.create();
    const records = createRecordRepository(context, context.tables.deliveries);

    await expect(records.findById('missing')).resolves.toEqual({
      ok: true,
      value: undefined,
    });
  });
});
