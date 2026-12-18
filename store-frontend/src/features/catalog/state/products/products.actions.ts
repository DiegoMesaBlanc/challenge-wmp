import { createAction, createAsyncThunk } from '@reduxjs/toolkit';

import { readErrorCode } from '../../../../shared/api/api-error/read-error-code';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import type { Product } from '../../types/product.types';
import type { ProductsThunkConfig } from './products.types';

export const productSelected = createAction<string>('products/productSelected');

export const productSelectionCleared = createAction(
  'products/productSelectionCleared',
);

export const fetchProducts = createAsyncThunk<
  readonly Product[],
  void,
  ProductsThunkConfig
>(
  'products/fetchProducts',
  async (_, { extra, rejectWithValue }) => {
    try {
      return await extra.catalogApi.listProducts();
    } catch (error) {
      return rejectWithValue(readErrorCode(error));
    }
  },
  {
    // A second request while one is in flight would only repeat it.
    condition: (_, { getState }) =>
      getState().products.status !== LOAD_STATUS.LOADING,
  },
);
