import type { Product } from '../../types/product.types';

export interface CatalogApi {
  listProducts(): Promise<readonly Product[]>;
}
