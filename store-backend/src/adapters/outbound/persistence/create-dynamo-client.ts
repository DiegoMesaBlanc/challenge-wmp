import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { AWS_ATTEMPT_LIMITS } from '../aws-attempt-limits.js';
import type { DynamoClientOptions } from './dynamo-client.types.js';

export const createDynamoClient = (
  options: DynamoClientOptions,
): DynamoDBDocumentClient => {
  const client = new DynamoDBClient({
    region: options.region,
    endpoint: options.endpoint,
    credentials: options.credentials,
    maxAttempts: AWS_ATTEMPT_LIMITS.maxAttempts,
    // Bounds of one attempt; runBounded adds the deadline of the whole call.
    requestHandler: options.requestHandler ?? AWS_ATTEMPT_LIMITS.requestHandler,
  });

  return DynamoDBDocumentClient.from(client, {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  });
};
