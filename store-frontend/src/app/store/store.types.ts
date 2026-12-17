import type { CatalogApi } from '../../features/catalog';
import type { createStore } from './store';

// What the thunks receive besides the state. Each feature adds its own client.
export interface StoreServices {
  readonly catalogApi: CatalogApi;
}

export type AppStore = ReturnType<typeof createStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
