import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { CheckoutProduct } from '../../types/checkout-product.types';

export interface OrderSummaryProps {
  readonly product: CheckoutProduct;
  readonly fees: CheckoutConfig['fees'];
}
