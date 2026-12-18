import { createReducer } from '@reduxjs/toolkit';

import { API_ERROR } from '../../../../shared/api/api-error/api-error-codes';
import { LOAD_STATUS } from '../../../../shared/constants/load-status/load-status';
import {
  fetchProducts,
  productSelected,
  productSelectionCleared,
} from './products.actions';
import type { ProductsState } from './products.types';

const initialState: ProductsState = {
  items: [],
  status: LOAD_STATUS.IDLE,
  errorCode: undefined,
  selectedProductId: undefined,
};

export const productsReducer = createReducer(initialState, (builder) => {
  builder
    .addCase(fetchProducts.pending, (state) => ({
      ...state,
      status: LOAD_STATUS.LOADING,
      errorCode: undefined,
    }))
    .addCase(fetchProducts.fulfilled, (state, action) => ({
      ...state,
      items: action.payload,
      status: LOAD_STATUS.SUCCEEDED,
    }))
    .addCase(fetchProducts.rejected, (state, action) => ({
      ...state,
      status: LOAD_STATUS.FAILED,
      errorCode: action.payload ?? API_ERROR.UNKNOWN,
    }))
    .addCase(productSelected, (state, action) => ({
      ...state,
      selectedProductId: action.payload,
    }))
    .addCase(productSelectionCleared, (state) => ({
      ...state,
      selectedProductId: undefined,
    }));
});
