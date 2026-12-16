import { PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';

import { createCheckoutLedger } from '../../src/adapters/outbound/persistence/checkout-ledger.js';
import type { PersistenceContext } from '../../src/adapters/outbound/persistence/persistence.types.js';
import { createInMemoryStore } from '../../src/testing/in-memory-store.js';
import type { LedgerHarness } from './ledger-harness.types.js';
import { createLocalTables } from './local-tables.js';

const readAll = async <T extends { readonly id: string }>(
  { client }: PersistenceContext,
  TableName: string,
): Promise<Map<string, T>> => {
  const { Items = [] } = await client.send(
    new ScanCommand({ TableName, ConsistentRead: true }),
  );
  return new Map((Items as T[]).map((item) => [item.id, item]));
};

const memoryHarness = (): LedgerHarness => ({
  seed: async (seed) => {
    const store = createInMemoryStore(seed);
    return {
      ledger: store.ledger,
      snapshot: async () => structuredClone(store.data),
    };
  },
  close: async () => undefined,
});

const dynamoHarness = (): LedgerHarness => {
  const local = createLocalTables();

  return {
    seed: async ({ products, customers, transactions }) => {
      const context = await local.create();
      const { tables } = context;
      const rows = [
        ...products.map((item) => [tables.products, item] as const),
        ...customers.map((item) => [tables.customers, item] as const),
        ...transactions.map((item) => [tables.transactions, item] as const),
      ];
      await Promise.all(
        rows.map(([TableName, item]) =>
          context.client.send(new PutCommand({ TableName, Item: { ...item } })),
        ),
      );

      return {
        ledger: createCheckoutLedger(context),
        snapshot: async () => ({
          products: await readAll(context, tables.products),
          customers: await readAll(context, tables.customers),
          transactions: await readAll(context, tables.transactions),
          deliveries: await readAll(context, tables.deliveries),
        }),
      };
    },
    close: local.close,
  };
};

// The store is chosen explicitly, so a run never skips DynamoDB by accident.
export const createLedgerHarness = (): LedgerHarness =>
  process.env.LEDGER_STORE === 'dynamodb' ? dynamoHarness() : memoryHarness();
