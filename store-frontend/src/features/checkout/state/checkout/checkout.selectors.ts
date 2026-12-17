import type { CheckoutRootState } from './checkout.types';

export const selectCheckoutConfig = (state: CheckoutRootState) =>
  state.checkout.config;

export const selectCheckoutConfigStatus = (state: CheckoutRootState) =>
  state.checkout.configStatus;

export const selectCheckoutConfigErrorCode = (state: CheckoutRootState) =>
  state.checkout.configErrorCode;

export const selectCheckoutStatus = (state: CheckoutRootState) =>
  state.checkout.status;

export const selectCheckoutErrorCode = (state: CheckoutRootState) =>
  state.checkout.errorCode;

export const selectCheckoutTransaction = (state: CheckoutRootState) =>
  state.checkout.transaction;

export const selectCheckoutTransactionId = (state: CheckoutRootState) =>
  state.checkout.transactionId;
