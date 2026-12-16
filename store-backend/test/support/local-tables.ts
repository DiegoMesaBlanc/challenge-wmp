import { randomUUID } from 'node:crypto';

import {
  CreateTableCommand,
  DeleteTableCommand,
  DynamoDBClient,
} from '@aws-sdk/client-dynamodb';

import { createDynamoClient } from '../../src/adapters/outbound/persistence/create-dynamo-client.js';
import type { PersistenceContext } from '../../src/adapters/outbound/persistence/persistence.types.js';
import { localEndpoint } from './local-endpoint.js';
import type { LocalTables } from './local-tables.types.js';

const NAMES = ['products', 'transactions', 'customers', 'deliveries'] as const;

export const createLocalTables = (): LocalTables => {
  const options = {
    region: 'local',
    endpoint: localEndpoint(process.env.DYNAMODB_ENDPOINT),
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
  };
  const admin = new DynamoDBClient(options);
  const client = createDynamoClient(options);
  const created: string[] = [];
  const failures: unknown[] = [];

  return {
    failures,
    create: async (): Promise<PersistenceContext> => {
      const prefix = `test-${randomUUID()}`;
      const tables = {
        products: `${prefix}-products`,
        transactions: `${prefix}-transactions`,
        customers: `${prefix}-customers`,
        deliveries: `${prefix}-deliveries`,
      };

      await Promise.all(
        NAMES.map((name) =>
          admin.send(
            new CreateTableCommand({
              TableName: tables[name],
              BillingMode: 'PAY_PER_REQUEST',
              AttributeDefinitions: [
                { AttributeName: 'id', AttributeType: 'S' },
              ],
              KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
            }),
          ),
        ),
      );
      created.push(...Object.values(tables));

      return {
        client,
        tables,
        reportFailure: (failure) => failures.push(failure),
      };
    },
    close: async () => {
      await Promise.all(
        created.map((TableName) =>
          admin.send(new DeleteTableCommand({ TableName })),
        ),
      );
      admin.destroy();
      client.destroy();
    },
  };
};
