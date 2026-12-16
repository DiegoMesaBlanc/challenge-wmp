import { createDynamoClient } from '../../src/adapters/outbound/persistence/create-dynamo-client.js';
import type { DynamoClientOptions } from '../../src/adapters/outbound/persistence/dynamo-client.types.js';
import type { PersistenceFailure } from '../../src/adapters/outbound/persistence/persistence.types.js';
import type { StubContext } from './stub-context.types.js';
import { startStubDynamo } from './stub-dynamo.js';

export const createStubContext = async (
  requestHandler?: DynamoClientOptions['requestHandler'],
): Promise<StubContext> => {
  const stub = await startStubDynamo();
  const client = createDynamoClient({
    region: 'local',
    endpoint: stub.endpoint,
    credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    requestHandler,
  });
  const failures: PersistenceFailure[] = [];

  return {
    stub,
    failures,
    context: {
      client,
      tables: {
        products: 'products',
        transactions: 'transactions',
        customers: 'customers',
        deliveries: 'deliveries',
      },
      reportFailure: (failure) => failures.push(failure),
    },
    close: async () => {
      client.destroy();
      await stub.close();
    },
  };
};
