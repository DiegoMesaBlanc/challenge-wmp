import type { Currency } from '../../../shared/types/currency.types';

export interface CheckoutConfig {
  readonly fees: {
    readonly baseFeeInCents: number;
    readonly deliveryFeeInCents: number;
  };
  readonly currency: Currency;
  readonly paymentApiUrl: string;
  readonly publicKey: string;
}
