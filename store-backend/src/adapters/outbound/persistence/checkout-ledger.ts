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
import {
  APPROVE_RESULT,
  ATTACH_RESULT,
  CLAIM_RESULT,
  CREATE_RESULT,
  RELEASE_RESULT,
  RESERVE_RESULT,
} from '../../../domain/ports/ledger-results.js';
import { TRANSACTION_STATUS } from '../../../domain/entities/transaction-status-values.js';

export const createCheckoutLedger = (
  context: PersistenceContext,
): CheckoutLedger => {
  const { products, transactions, customers, deliveries } = context.tables;

  return {
    createPending: ({ transaction, customer }) =>
      writeAll(
        context,
        [newRecord(transactions, transaction), newRecord(customers, customer)],
        CREATE_RESULT.CREATED,
        ([taken]) => (taken ? CREATE_RESULT.ALREADY_EXISTS : undefined),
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
                ':processing': TRANSACTION_STATUS.PROCESSING,
                ':pending': TRANSACTION_STATUS.PENDING,
                ':reference': gatewayReference,
                ':at': reservedAt,
              },
            },
          },
          takeUnit(products, productId),
          customerExpiry(customers, customerId),
        ],
        RESERVE_RESULT.RESERVED,
        ([notPending, noStock]) => {
          if (notPending) return RESERVE_RESULT.NOT_PENDING;
          return noStock ? RESERVE_RESULT.OUT_OF_STOCK : undefined;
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
            ':processing': TRANSACTION_STATUS.PROCESSING,
            ':claim': submitClaimId,
            ':at': submittedAt,
          },
        },
        CLAIM_RESULT.CLAIMED,
        CLAIM_RESULT.NOT_CLAIMABLE,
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
            ':processing': TRANSACTION_STATUS.PROCESSING,
            ':charge': gatewayTransactionId,
            ':at': updatedAt,
          },
        },
        ATTACH_RESULT.SAVED,
        ATTACH_RESULT.NOT_PROCESSING,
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
                ':processing': TRANSACTION_STATUS.PROCESSING,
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
        RELEASE_RESULT.RELEASED,
        ([refused]) => (refused ? RELEASE_RESULT.NOT_APPLIED : undefined),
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
                ':processing': TRANSACTION_STATUS.PROCESSING,
                ':approved': TRANSACTION_STATUS.APPROVED,
                ':at': updatedAt,
                ':expiresAt': expiresAt,
              },
            },
          },
          newRecord(deliveries, delivery),
          customerExpiry(customers, transaction.customerId, expiresAt),
        ],
        APPROVE_RESULT.APPROVED,
        ([refused]) => (refused ? APPROVE_RESULT.NOT_APPLIED : undefined),
      ),
  };
};
