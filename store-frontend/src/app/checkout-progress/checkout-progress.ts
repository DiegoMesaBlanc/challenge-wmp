import { createSelector } from '@reduxjs/toolkit';

import { selectSelectedProductId } from '../../features/catalog';
import {
  isSavedTransactionId,
  selectCheckoutTransactionId,
} from '../../features/checkout';
import type { CheckoutProgress } from './checkout-progress.types';

const PRODUCT_ID = /^[\w-]{1,64}$/;

// The same object comes back while neither id changes, so the persistence
// only writes when something really changed.
export const selectCheckoutProgress = createSelector(
  [selectCheckoutTransactionId, selectSelectedProductId],
  (transactionId, productId): CheckoutProgress | undefined =>
    transactionId === undefined && productId === undefined
      ? undefined
      : { transactionId, productId },
);

// What was saved comes from the browser storage, so it is checked before use.
export const isCheckoutProgress = (
  value: unknown,
): value is CheckoutProgress => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const { transactionId, productId } = value as Record<string, unknown>;
  return (
    (transactionId === undefined || isSavedTransactionId(transactionId)) &&
    (productId === undefined ||
      (typeof productId === 'string' && PRODUCT_ID.test(productId))) &&
    (transactionId !== undefined || productId !== undefined)
  );
};
