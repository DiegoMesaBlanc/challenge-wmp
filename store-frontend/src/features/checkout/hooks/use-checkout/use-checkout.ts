import { useCallback, useEffect } from 'react';

import {
  useAppDispatch,
  useAppSelector,
} from '../../../../app/store/store-hooks';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import {
  checkoutReset,
  fetchCheckoutConfig,
  pollTransaction,
  submitPayment,
} from '../../state/checkout/checkout.actions';
import {
  selectCheckoutConfig,
  selectCheckoutConfigErrorCode,
  selectCheckoutConfigStatus,
  selectCheckoutErrorCode,
  selectCheckoutStatus,
  selectCheckoutTransaction,
  selectCheckoutTransactionId,
} from '../../state/checkout/checkout.selectors';
import type { PaymentRequest } from '../../types/payment-request.types';

// What the checkout screen needs: the fees, where the payment stands and the
// actions the customer can take. The fees are asked for once, when it opens.
export const useCheckout = () => {
  const dispatch = useAppDispatch();
  const config = useAppSelector(selectCheckoutConfig);
  const configStatus = useAppSelector(selectCheckoutConfigStatus);
  const configErrorCode = useAppSelector(selectCheckoutConfigErrorCode);
  const status = useAppSelector(selectCheckoutStatus);
  const errorCode = useAppSelector(selectCheckoutErrorCode);
  const transaction = useAppSelector(selectCheckoutTransaction);
  const transactionId = useAppSelector(selectCheckoutTransactionId);

  const loadConfig = useCallback(() => {
    void dispatch(fetchCheckoutConfig());
  }, [dispatch]);
  const pay = useCallback(
    (request: PaymentRequest) => {
      void dispatch(submitPayment(request));
    },
    [dispatch],
  );
  const checkAgain = useCallback(
    (transactionId: string) => {
      void dispatch(pollTransaction(transactionId));
    },
    [dispatch],
  );

  // Forgets the purchase that ended, keeping the fees, so a new card can be tried.
  const startOver = useCallback(() => {
    dispatch(checkoutReset());
  }, [dispatch]);

  useEffect(() => {
    if (configStatus === LOAD_STATUS.IDLE) loadConfig();
  }, [configStatus, loadConfig]);

  return {
    config,
    configStatus,
    configErrorCode,
    status,
    errorCode,
    transaction,
    transactionId,
    loadConfig,
    pay,
    checkAgain,
    startOver,
  };
};
