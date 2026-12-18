import { createAction, createAsyncThunk } from '@reduxjs/toolkit';

import { readErrorCode } from '../../../../shared/api/api-error/read-error-code';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import { CHECKOUT_ERROR } from '../../constants/checkout-error/checkout-error';
import { CHECKOUT_SETTINGS } from '../../constants/checkout-settings/checkout-settings';
import { TRANSACTION_STATUS } from '../../constants/transaction-status/transaction-status';
import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { PaymentRequest } from '../../types/payment-request.types';
import type { Transaction } from '../../types/transaction.types';
import type { CheckoutThunk, CheckoutThunkConfig } from './checkout.types';
import { orderKeyOf } from './order-key';

export const paymentStarted = createAction('checkout/paymentStarted');
export const paymentFinished = createAction('checkout/paymentFinished');
export const paymentFailed = createAction<string>('checkout/paymentFailed');
export const orderCreated = createAction<{
  readonly transaction: Transaction;
  readonly key: string;
}>('checkout/orderCreated');
export const transactionUpdated = createAction<Transaction>(
  'checkout/transactionUpdated',
);
export const checkoutRestored = createAction<string>(
  'checkout/checkoutRestored',
);
export const checkoutReset = createAction('checkout/checkoutReset');

export const fetchCheckoutConfig = createAsyncThunk<
  CheckoutConfig,
  void,
  CheckoutThunkConfig
>(
  'checkout/fetchCheckoutConfig',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.checkoutApi.getConfig();
    } catch (error) {
      return rejectWithValue(readErrorCode(error));
    }
  },
  {
    condition: (_, { getState }) =>
      getState().checkout.configStatus !== LOAD_STATUS.LOADING,
  },
);

// Asks for the transaction again while the bank is still working on it. Only
// the attempts of CHECKOUT_SETTINGS are made; after that the customer decides
// whether to check again.
export const pollTransaction = createAsyncThunk<
  Transaction,
  string,
  CheckoutThunkConfig
>(
  'checkout/pollTransaction',
  async (transactionId, { dispatch, extra, rejectWithValue }) => {
    try {
      for (
        let attempt = 1;
        attempt <= CHECKOUT_SETTINGS.POLL_MAX_ATTEMPTS;
        attempt += 1
      ) {
        // One request after the other on purpose: each answer decides whether
        // there is a next one.
        const transaction =
          await extra.checkoutApi.getTransaction(transactionId);
        dispatch(transactionUpdated(transaction));
        if (transaction.status !== TRANSACTION_STATUS.PROCESSING) {
          return transaction;
        }
        if (attempt < CHECKOUT_SETTINGS.POLL_MAX_ATTEMPTS) {
          await extra.wait(CHECKOUT_SETTINGS.POLL_INTERVAL_MS);
        }
      }
      return rejectWithValue(CHECKOUT_ERROR.STILL_PROCESSING);
    } catch (error) {
      return rejectWithValue(readErrorCode(error));
    }
  },
);

// This one is a plain thunk and not createAsyncThunk on purpose: the argument
// of an async thunk is copied into every action it dispatches, and the card
// must never travel in an action. Here it only lives in this function.
export const submitPayment =
  ({ order, card, installments }: PaymentRequest): CheckoutThunk =>
  async (dispatch, getState, extra) => {
    // A second click while the first payment runs would open a second order.
    if (getState().checkout.status === LOAD_STATUS.LOADING) return;

    dispatch(paymentStarted());
    try {
      const existing = getState().checkout.transaction;
      if (existing?.status === TRANSACTION_STATUS.PROCESSING) {
        // A payment is already in the bank's hands; paying again could charge twice.
        await dispatch(pollTransaction(existing.id));
        return;
      }

      const config =
        getState().checkout.config ?? (await extra.checkoutApi.getConfig());
      // A transaction that was created but not paid is reused for the same
      // order, so a retry after a card error does not leave a trail of orders.
      // If the customer changed anything, the old order is left behind.
      const key = orderKeyOf(order);
      const created =
        existing?.status === TRANSACTION_STATUS.PENDING &&
        getState().checkout.orderKey === key
          ? existing
          : await extra.checkoutApi.createTransaction({
              ...order,
              transactionId: extra.newId(),
            });
      dispatch(orderCreated({ transaction: created, key }));

      const gateway = extra.createGatewayApi(config);
      const acceptance = await gateway.getAcceptance();
      const cardToken = await gateway.tokenizeCard(card);
      const paid = await extra.checkoutApi.pay(created.id, {
        cardToken,
        acceptanceToken: acceptance.acceptanceToken,
        personalDataToken: acceptance.personalDataToken,
        installments,
      });
      dispatch(transactionUpdated(paid));

      if (paid.status === TRANSACTION_STATUS.PROCESSING) {
        await dispatch(pollTransaction(paid.id));
        return;
      }
      dispatch(paymentFinished());
    } catch (error) {
      dispatch(paymentFailed(readErrorCode(error)));
    }
  };

// Picks the purchase up again after a page refresh.
export const restoreCheckout =
  (transactionId: string): CheckoutThunk =>
  async (dispatch) => {
    dispatch(checkoutRestored(transactionId));
    await dispatch(pollTransaction(transactionId));
  };
