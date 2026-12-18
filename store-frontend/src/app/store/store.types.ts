import type { CatalogApi } from '../../features/catalog';
import type { CheckoutServices } from '../../features/checkout';
import type { createStore } from './store';

// What the thunks receive besides the state. Each feature adds its own services.
export interface StoreServices extends CheckoutServices {
  readonly catalogApi: CatalogApi;
}

export type AppStore = ReturnType<typeof createStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
