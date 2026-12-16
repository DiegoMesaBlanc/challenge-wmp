import type { CheckoutLedger } from '../../../domain/ports/checkout-ledger.js';
import { updateIf, writeAll } from './conditional-write.js';
import {
  customerExpiry,
  newRecord,
  returnUnit,
  STATUS_NAME,
  takeUnit,
} from './ledger-items.js';
import type { PersistenceContext } from './persistence.types.js';

export const createCheckoutLedger = (
  context: PersistenceContext,
): CheckoutLedger => {
  const { products, transactions, customers, deliveries } = context.tables;

  return {
    createPending: ({ transaction, customer }) =>
      writeAll(
        context,
        [newRecord(transactions, transaction), newRecord(customers, customer)],
        'CREATED' as const,
        ([taken]) => (taken ? ('ALREADY_EXISTS' as const) : undefined),
      ),

    reserve: ({
      transactionId,
      productId,
      customerId,
      gatewayReference,
      reservedAt,
    }) =>
      writeAll(
        context,
        [
          {
            Update: {
              TableName: transactions,
              Key: { id: transactionId },
              UpdateExpression:
                'SET #status = :processing, gatewayReference = :reference, reservedAt = :at, updatedAt = :at REMOVE expiresAt',
              ConditionExpression: '#status = :pending',
              ExpressionAttributeNames: STATUS_NAME,
              ExpressionAttributeValues: {
                ':processing': 'PROCESSING',
                ':pending': 'PENDING',
                ':reference': gatewayReference,
                ':at': reservedAt,
              },
            },
          },
          takeUnit(products, productId),
          customerExpiry(customers, customerId),
        ],
        'RESERVED' as const,
        ([notPending, noStock]) => {
          if (notPending) return 'NOT_PENDING' as const;
          return noStock ? ('OUT_OF_STOCK' as const) : undefined;
        },
      ),

    claim: ({ transactionId, submitClaimId, submittedAt }) =>
      updateIf(
        context,
        {
          TableName: transactions,
          Key: { id: transactionId },
          UpdateExpression:
            'SET submitClaimId = :claim, submittedAt = :at, updatedAt = :at',
          ConditionExpression:
            '#status = :processing AND attribute_not_exists(submittedAt)',
          ExpressionAttributeNames: STATUS_NAME,
          ExpressionAttributeValues: {
            ':processing': 'PROCESSING',
            ':claim': submitClaimId,
            ':at': submittedAt,
          },
        },
        'CLAIMED' as const,
        'NOT_CLAIMABLE' as const,
      ),

    attachGatewayTransaction: ({
      transactionId,
      gatewayTransactionId,
      updatedAt,
    }) =>
      updateIf(
        context,
        {
          TableName: transactions,
          Key: { id: transactionId },
          UpdateExpression:
            'SET gatewayTransactionId = :charge, updatedAt = :at',
          ConditionExpression: '#status = :processing',
          ExpressionAttributeNames: STATUS_NAME,
          ExpressionAttributeValues: {
            ':processing': 'PROCESSING',
            ':charge': gatewayTransactionId,
            ':at': updatedAt,
          },
        },
        'SAVED' as const,
        'NOT_PROCESSING' as const,
      ),

    release: ({
      transaction,
      status,
      statusReason,
      updatedAt,
      expiresAt,
      onlyIfUnclaimed,
    }) =>
      writeAll(
        context,
        [
          {
            Update: {
              TableName: transactions,
              Key: { id: transaction.id },
              UpdateExpression:
                'SET #status = :status, statusReason = :reason, updatedAt = :at, expiresAt = :expiresAt',
              ConditionExpression: onlyIfUnclaimed
                ? '#status = :processing AND attribute_not_exists(submittedAt)'
                : '#status = :processing',
              ExpressionAttributeNames: STATUS_NAME,
              ExpressionAttributeValues: {
                ':processing': 'PROCESSING',
                ':status': status,
                ':reason': statusReason,
                ':at': updatedAt,
                ':expiresAt': expiresAt,
              },
            },
          },
          returnUnit(products, transaction.productId),
          customerExpiry(customers, transaction.customerId, expiresAt),
        ],
        'RELEASED' as const,
        ([refused]) => (refused ? ('NOT_APPLIED' as const) : undefined),
      ),

    approve: ({ transaction, delivery, updatedAt, expiresAt }) =>
      writeAll(
        context,
        [
          {
            Update: {
              TableName: transactions,
              Key: { id: transaction.id },
              UpdateExpression:
                'SET #status = :approved, updatedAt = :at, expiresAt = :expiresAt',
              ConditionExpression: '#status = :processing',
              ExpressionAttributeNames: STATUS_NAME,
              ExpressionAttributeValues: {
                ':processing': 'PROCESSING',
                ':approved': 'APPROVED',
                ':at': updatedAt,
                ':expiresAt': expiresAt,
              },
            },
          },
          newRecord(deliveries, delivery),
          customerExpiry(customers, transaction.customerId, expiresAt),
        ],
        'APPROVED' as const,
        ([refused]) => (refused ? ('NOT_APPLIED' as const) : undefined),
      ),
  };
};
