import type { TransactItem } from './persistence.types.js';

// "status" is a reserved word in DynamoDB expressions.
export const STATUS_NAME = { '#status': 'status' };

export const takeUnit = (table: string, id: string): TransactItem => ({
  Update: {
    TableName: table,
    Key: { id },
    UpdateExpression: 'SET stock = stock - :one',
    ConditionExpression: 'stock >= :one',
    ExpressionAttributeValues: { ':one': 1 },
  },
});

export const returnUnit = (table: string, id: string): TransactItem => ({
  Update: {
    TableName: table,
    Key: { id },
    UpdateExpression: 'SET stock = stock + :one',
    ConditionExpression: 'attribute_exists(id)',
    ExpressionAttributeValues: { ':one': 1 },
  },
});

// Without an expiry the customer is kept until a final status sets one again.
export const customerExpiry = (
  table: string,
  id: string,
  expiresAt?: number,
): TransactItem => ({
  Update: {
    TableName: table,
    Key: { id },
    ConditionExpression: 'attribute_exists(id)',
    ...(expiresAt === undefined
      ? { UpdateExpression: 'REMOVE expiresAt' }
      : {
          UpdateExpression: 'SET expiresAt = :expiresAt',
          ExpressionAttributeValues: { ':expiresAt': expiresAt },
        }),
  },
});

export const newRecord = (table: string, item: object): TransactItem => ({
  Put: {
    TableName: table,
    Item: { ...item },
    ConditionExpression: 'attribute_not_exists(id)',
  },
});
