import type { LoadStatus } from '../../../../shared/types/load-status.types';
import type { CatalogApi } from '../../services/catalog-api/catalog-api.types';
import type { Product } from '../../types/product.types';

export interface ProductsState {
  readonly items: readonly Product[];
  readonly status: LoadStatus;
  readonly errorCode: string | undefined;
  readonly selectedProductId: string | undefined;
}

// The part of the whole state this unit reads, whatever else the store holds.
export interface ProductsRootState {
  readonly products: ProductsState;
}

export interface ProductsThunkConfig {
  readonly state: ProductsRootState;
  readonly extra: { readonly catalogApi: CatalogApi };
  readonly rejectValue: string;
}
