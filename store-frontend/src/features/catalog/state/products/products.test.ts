import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, jest, test } from '@jest/globals';

import { ApiError } from '../../../../shared/api/api-error/api-error';
import type { CatalogApi } from '../../services/catalog-api/catalog-api.types';
import type { Product } from '../../types/product.types';
import {
  fetchProducts,
  productSelected,
  productSelectionCleared,
} from './products.actions';
import { productsReducer } from './products.reducer';
import {
  selectProducts,
  selectProductsErrorCode,
  selectProductsStatus,
  selectSelectedProduct,
  selectSelectedProductId,
} from './products.selectors';

const watch: Product = {
  id: 'sport-watch',
  name: 'Sport watch',
  description: 'Tracks every run',
  priceInCents: 18_990_000,
  currency: 'COP',
  stock: 3,
  imageUrl: '/images/sport-watch.svg',
};

const storeWith = (catalogApi: CatalogApi) =>
  configureStore({
    reducer: { products: productsReducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: { catalogApi } } }),
  });

describe('products state', () => {
  test('starts idle and empty', () => {
    const state = { products: productsReducer(undefined, { type: '@@init' }) };

    expect(selectProductsStatus(state)).toBe('idle');
    expect(selectProducts(state)).toEqual([]);
    expect(selectProductsErrorCode(state)).toBeUndefined();
    expect(selectSelectedProduct(state)).toBeUndefined();
  });

  test('keeps the products the api returns and marks the load as done', async () => {
    const store = storeWith({ listProducts: async () => [watch] });

    const pending = store.dispatch(fetchProducts());
    expect(selectProductsStatus(store.getState())).toBe('loading');
    await pending;

    expect(selectProductsStatus(store.getState())).toBe('succeeded');
    expect(selectProducts(store.getState())).toEqual([watch]);
  });

  test('keeps the error code when the api fails, and clears it on the next try', async () => {
    const listProducts = jest
      .fn<CatalogApi['listProducts']>()
      .mockRejectedValueOnce(new ApiError('RATE_LIMITED', 429))
      .mockResolvedValueOnce([watch]);
    const store = storeWith({ listProducts });

    await store.dispatch(fetchProducts());
    expect(selectProductsStatus(store.getState())).toBe('failed');
    expect(selectProductsErrorCode(store.getState())).toBe('RATE_LIMITED');

    await store.dispatch(fetchProducts());
    expect(selectProductsStatus(store.getState())).toBe('succeeded');
    expect(selectProductsErrorCode(store.getState())).toBeUndefined();
  });

  test('names an error that is not an ApiError as unknown', async () => {
    const store = storeWith({
      listProducts: async () => {
        throw new TypeError('bad');
      },
    });

    await store.dispatch(fetchProducts());

    expect(selectProductsErrorCode(store.getState())).toBe('UNKNOWN_ERROR');
  });

  test('uses the unknown code when a rejection carries no payload', () => {
    const state = productsReducer(undefined, {
      type: fetchProducts.rejected.type,
    });

    expect(state.status).toBe('failed');
    expect(state.errorCode).toBe('UNKNOWN_ERROR');
  });

  test('does not ask the api again while a request is in flight', async () => {
    const listProducts = jest.fn<CatalogApi['listProducts']>(async () => [
      watch,
    ]);
    const store = storeWith({ listProducts });

    await Promise.all([
      store.dispatch(fetchProducts()),
      store.dispatch(fetchProducts()),
    ]);

    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  test('selects a product by id and finds it among the loaded ones', async () => {
    const store = storeWith({ listProducts: async () => [watch] });
    await store.dispatch(fetchProducts());

    store.dispatch(productSelected('sport-watch'));

    expect(selectSelectedProduct(store.getState())).toEqual(watch);
    expect(selectSelectedProductId(store.getState())).toBe('sport-watch');
  });

  test('forgets the selected product when the selection is cleared', () => {
    const store = storeWith({ listProducts: async () => [watch] });
    store.dispatch(productSelected('sport-watch'));

    store.dispatch(productSelectionCleared());

    expect(selectSelectedProductId(store.getState())).toBeUndefined();
    expect(selectSelectedProduct(store.getState())).toBeUndefined();
  });
});
