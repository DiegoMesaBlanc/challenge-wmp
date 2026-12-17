import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { productsReducer } from '../../features/catalog';
import { checkoutReducer } from '../../features/checkout';
import type { StoreServices } from './store.types';

const rootReducer = combineReducers({
  products: productsReducer,
  checkout: checkoutReducer,
});

// The services come from the caller, so a test can hand in fakes and only
// the composition root builds the real clients.
export const createStore = (services: StoreServices) =>
  configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: services } }),
  });
