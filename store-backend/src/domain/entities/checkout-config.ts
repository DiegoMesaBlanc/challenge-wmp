import type { Currency } from './currency.js';
import type { Fees } from './fees.js';

export interface CheckoutConfig {
  readonly fees: Fees;
  readonly currency: Currency;
  readonly paymentApiUrl: string;
  readonly publicKey: string;
}
