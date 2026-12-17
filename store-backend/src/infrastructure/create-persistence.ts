import { Logger } from '@nestjs/common';

import { createDynamoClient } from '../adapters/outbound/persistence/create-dynamo-client.js';
import type { PersistenceContext } from '../adapters/outbound/persistence/persistence.types.js';
import type { AppConfig } from './config/config.types.js';

// Shared by the application and the seed script: one way to reach the tables.
export const createPersistence = (config: AppConfig): PersistenceContext => {
  const logger = new Logger('Persistence');

  return {
    client: createDynamoClient({
      region: config.region,
      endpoint: config.dynamoEndpoint,
    }),
    tables: config.tables,
    reportFailure: (failure) => logger.error(failure),
  };
};
