import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { productsReducer } from '../../features/catalog';
import { checkoutReducer } from '../../features/checkout';
import type { StoreServices } from './store.types';

const rootReducer = combineReducers({
  products: productsReducer,
  checkout: checkoutReducer,
});

// The services come from the caller, so a test can hand in fakes and only
// the composition root builds the real clients. The browser state inspector
// is only for development builds, since the state holds the order's data.
export const createStore = (services: StoreServices, devTools = false) =>
  configureStore({
    reducer: rootReducer,
    devTools,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: services } }),
  });
