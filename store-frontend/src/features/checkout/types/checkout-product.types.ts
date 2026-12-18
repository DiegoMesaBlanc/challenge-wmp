import type { Currency } from '../../../shared/types/currency.types';

// What the checkout needs to know about the product being bought; the catalog
// product has more, and fits this shape as it is.
export interface CheckoutProduct {
  readonly id: string;
  readonly name: string;
  readonly priceInCents: number;
  readonly currency: Currency;
}
