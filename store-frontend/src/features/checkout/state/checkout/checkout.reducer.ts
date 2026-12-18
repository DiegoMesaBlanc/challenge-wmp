import { createReducer } from '@reduxjs/toolkit';

import { API_ERROR } from '../../../../shared/api/api-error/api-error-codes';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import {
  checkoutReset,
  checkoutRestored,
  fetchCheckoutConfig,
  orderAttempted,
  orderCreated,
  paymentFailed,
  paymentFinished,
  paymentStarted,
  pollTransaction,
  transactionUpdated,
} from './checkout.actions';
import type { CheckoutState } from './checkout.types';

const initialState: CheckoutState = {
  config: undefined,
  configStatus: LOAD_STATUS.IDLE,
  configErrorCode: undefined,
  status: LOAD_STATUS.IDLE,
  errorCode: undefined,
  transactionId: undefined,
  transaction: undefined,
  orderKey: undefined,
  attempt: undefined,
};

export const checkoutReducer = createReducer(initialState, (builder) => {
  builder
    .addCase(fetchCheckoutConfig.pending, (state) => ({
      ...state,
      configStatus: LOAD_STATUS.LOADING,
      configErrorCode: undefined,
    }))
    .addCase(fetchCheckoutConfig.fulfilled, (state, action) => ({
      ...state,
      config: action.payload,
      configStatus: LOAD_STATUS.SUCCEEDED,
    }))
    .addCase(fetchCheckoutConfig.rejected, (state, action) => ({
      ...state,
      configStatus: LOAD_STATUS.FAILED,
      configErrorCode: action.payload ?? API_ERROR.UNKNOWN,
    }))
    .addCase(paymentStarted, (state) => ({
      ...state,
      status: LOAD_STATUS.LOADING,
      errorCode: undefined,
    }))
    .addCase(paymentFinished, (state) => ({
      ...state,
      status: LOAD_STATUS.SUCCEEDED,
    }))
    .addCase(paymentFailed, (state, action) => ({
      ...state,
      status: LOAD_STATUS.FAILED,
      errorCode: action.payload,
    }))
    .addCase(transactionUpdated, (state, action) => ({
      ...state,
      transactionId: action.payload.id,
      transaction: action.payload,
    }))
    .addCase(orderAttempted, (state, action) => ({
      ...state,
      attempt: action.payload,
    }))
    .addCase(orderCreated, (state, action) => ({
      ...state,
      transactionId: action.payload.transaction.id,
      transaction: action.payload.transaction,
      orderKey: action.payload.key,
      // The transaction exists now; the id was only needed until it did.
      attempt: undefined,
    }))
    .addCase(pollTransaction.pending, (state) => ({
      ...state,
      status: LOAD_STATUS.LOADING,
      errorCode: undefined,
    }))
    .addCase(pollTransaction.fulfilled, (state) => ({
      ...state,
      status: LOAD_STATUS.SUCCEEDED,
    }))
    .addCase(pollTransaction.rejected, (state, action) => ({
      ...state,
      status: LOAD_STATUS.FAILED,
      errorCode: action.payload ?? API_ERROR.UNKNOWN,
    }))
    .addCase(checkoutRestored, (state, action) => ({
      ...state,
      transactionId: action.payload,
    }))
    // The fees do not depend on the purchase, so they are kept.
    .addCase(checkoutReset, (state) => ({
      ...initialState,
      config: state.config,
      configStatus: state.configStatus,
    }));
});
