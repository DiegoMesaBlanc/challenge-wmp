import { CURRENCIES } from '../../../../shared/constants/currency/currency';
import {
  readInteger,
  readOneOf,
  readOptionalString,
  readRecord,
  readString,
} from '../../../../shared/api/response-reader/response-reader';
import { TRANSACTION_STATUSES } from '../../constants/transaction-status/transaction-status';
import type { Amounts, Transaction } from '../../types/transaction.types';

const parseAmounts = (value: unknown): Amounts => {
  const record = readRecord(value);
  return {
    productInCents: readInteger(record, 'productInCents'),
    baseFeeInCents: readInteger(record, 'baseFeeInCents'),
    deliveryFeeInCents: readInteger(record, 'deliveryFeeInCents'),
    totalInCents: readInteger(record, 'totalInCents'),
    currency: readOneOf(record, 'currency', CURRENCIES),
  };
};

export const parseTransaction = (value: unknown): Transaction => {
  const record = readRecord(value);
  return {
    id: readString(record, 'id'),
    status: readOneOf(record, 'status', TRANSACTION_STATUSES),
    statusReason: readOptionalString(record, 'statusReason'),
    productId: readString(record, 'productId'),
    quantity: readInteger(record, 'quantity'),
    amounts: parseAmounts(record.amounts),
    customerId: readString(record, 'customerId'),
    deliveryId: readOptionalString(record, 'deliveryId'),
    createdAt: readString(record, 'createdAt'),
    updatedAt: readString(record, 'updatedAt'),
  };
};
