import type { CheckoutProduct } from '../../types/checkout-product.types';

export interface CheckoutModalProps {
  readonly product: CheckoutProduct;
  readonly onClose: () => void;
}
