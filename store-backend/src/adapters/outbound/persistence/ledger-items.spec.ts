import { describe, expect, test } from '@jest/globals';

import {
  customerExpiry,
  newRecord,
  returnUnit,
  takeUnit,
} from './ledger-items.js';

describe('ledger items', () => {
  test('never takes a unit that is not there', () => {
    expect(takeUnit('products', 'a').Update).toMatchObject({
      ConditionExpression: 'stock >= :one',
    });
  });

  test.each([
    ['returned unit', returnUnit('products', 'a').Update],
    ['customer expiry', customerExpiry('customers', 'a').Update],
  ])('requires an existing record for a %s', (_, update) => {
    expect(update).toMatchObject({
      ConditionExpression: 'attribute_exists(id)',
    });
  });

  test('removes or sets the customer expiry', () => {
    expect(customerExpiry('customers', 'a').Update).toMatchObject({
      UpdateExpression: 'REMOVE expiresAt',
    });
    expect(customerExpiry('customers', 'a', 9).Update).toMatchObject({
      UpdateExpression: 'SET expiresAt = :expiresAt',
      ExpressionAttributeValues: { ':expiresAt': 9 },
    });
  });

  test('never overwrites a new record', () => {
    expect(newRecord('deliveries', { id: 'a' }).Put).toEqual({
      TableName: 'deliveries',
      Item: { id: 'a' },
      ConditionExpression: 'attribute_not_exists(id)',
    });
  });
});
