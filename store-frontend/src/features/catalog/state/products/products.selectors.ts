import type { ProductsRootState } from './products.types';

export const selectProducts = (state: ProductsRootState) =>
  state.products.items;

export const selectProductsStatus = (state: ProductsRootState) =>
  state.products.status;

export const selectProductsErrorCode = (state: ProductsRootState) =>
  state.products.errorCode;

export const selectSelectedProductId = (state: ProductsRootState) =>
  state.products.selectedProductId;

export const selectSelectedProduct = (state: ProductsRootState) =>
  state.products.items.find(
    (product) => product.id === state.products.selectedProductId,
  );
