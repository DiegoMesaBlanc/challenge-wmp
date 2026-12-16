import type {
  DynamoDBDocumentClient,
  TransactWriteCommandInput,
} from '@aws-sdk/lib-dynamodb';

export interface TableNames {
  readonly products: string;
  readonly transactions: string;
  readonly customers: string;
  readonly deliveries: string;
}

// What may be logged about a failed call: nothing that echoes its data.
export interface PersistenceFailure {
  readonly name: string;
  readonly httpStatusCode?: number;
  readonly requestId?: string;
}

export interface PersistenceContext {
  readonly client: DynamoDBDocumentClient;
  readonly tables: TableNames;
  readonly reportFailure: (failure: PersistenceFailure) => void;
}

export type TransactItem = NonNullable<
  TransactWriteCommandInput['TransactItems']
>[number];
