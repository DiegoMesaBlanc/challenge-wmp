import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { CheckoutProduct } from '../../types/checkout-product.types';

// What the customer pays: the product plus the two fees.
export const orderTotal = (
  product: CheckoutProduct,
  fees: CheckoutConfig['fees'],
): number =>
  product.priceInCents + fees.baseFeeInCents + fees.deliveryFeeInCents;
