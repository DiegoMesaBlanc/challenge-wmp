import type { Product } from '../../types/product.types';

export interface ProductCardProps {
  readonly product: Product;
  readonly onPay: (productId: string) => void;
}
