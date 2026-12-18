import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';

import type { LoadStatus } from '../../../../shared/types/load-status.types';
import type { CheckoutApi } from '../../services/checkout-api/checkout-api.types';
import type { GatewayApi } from '../../services/gateway-api/gateway-api.types';
import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { Transaction } from '../../types/transaction.types';

export interface CheckoutState {
  readonly config: CheckoutConfig | undefined;
  readonly configStatus: LoadStatus;
  readonly configErrorCode: string | undefined;
  // The payment sequence: idle, running, finished or stopped by a failure.
  readonly status: LoadStatus;
  readonly errorCode: string | undefined;
  readonly transactionId: string | undefined;
  readonly transaction: Transaction | undefined;
  // Which order the transaction was created for; not kept after a refresh.
  readonly orderKey: string | undefined;
  // The id the browser picked for the order being created, and the order it
  // belongs to. It stays the same until the order changes, so a retry after a
  // lost answer reaches the same transaction.
  readonly attempt: { readonly key: string; readonly id: string } | undefined;
}

// The part of the whole state this unit reads, whatever else the store holds.
export interface CheckoutRootState {
  readonly checkout: CheckoutState;
}

// What the thunks receive besides the state. The gateway client is built from
// the public key and address the backend sends, so it comes as a factory.
export interface CheckoutServices {
  readonly checkoutApi: CheckoutApi;
  readonly createGatewayApi: (config: CheckoutConfig) => GatewayApi;
  readonly newId: () => string;
  readonly wait: (milliseconds: number) => Promise<void>;
}

export interface CheckoutThunkConfig {
  readonly state: CheckoutRootState;
  readonly extra: CheckoutServices;
  readonly rejectValue: string;
}

export type CheckoutThunk = ThunkAction<
  Promise<void>,
  CheckoutRootState,
  CheckoutServices,
  UnknownAction
>;
