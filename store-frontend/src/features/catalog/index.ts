export { ProductList } from './components/product-list/product-list';
export { createCatalogApi } from './services/catalog-api/catalog-api';
export type { CatalogApi } from './services/catalog-api/catalog-api.types';
export {
  fetchProducts,
  productSelected,
} from './state/products/products.actions';
export { productsReducer } from './state/products/products.reducer';
export {
  selectProducts,
  selectProductsErrorCode,
  selectProductsStatus,
  selectSelectedProduct,
} from './state/products/products.selectors';
export type { Product } from './types/product.types';
