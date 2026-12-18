import { createCatalogApi } from '../../../features/catalog';
import {
  createCheckoutApi,
  createGatewayApi,
  readGatewayClientOptions,
} from '../../../features/checkout';
import { API_TIMEOUT } from '../../../shared/api/api-timeouts/api-timeouts';
import { createHttpClient } from '../../../shared/api/http-client/http-client';
import { startCheckoutProgress } from '../../checkout-progress/start-checkout-progress';
import type { AppConfig } from '../../config/read-app-config/app-config.types';
import { getLocalStorage } from '../../persistence/persistence';
import { createStore } from '../store';

// Composition root: the only place that builds the real clients and gives
// them to the store. Everything else receives its services through the store.
export const createAppStore = (
  { apiUrl, gatewayOrigins }: AppConfig,
  devTools: boolean,
) => {
  const client = createHttpClient({
    baseUrl: apiUrl,
    timeoutMs: API_TIMEOUT.REQUEST_MS,
  });
  const store = createStore(
    {
      catalogApi: createCatalogApi(client),
      checkoutApi: createCheckoutApi(client),
      createGatewayApi: (config) =>
        createGatewayApi({
          client: createHttpClient(
            readGatewayClientOptions(config, gatewayOrigins),
          ),
          publicKey: config.publicKey,
        }),
      newId: () => crypto.randomUUID(),
      wait: (milliseconds) =>
        new Promise((resolve) => setTimeout(resolve, milliseconds)),
    },
    devTools,
  );

  // A refresh in the middle of a purchase picks it up again.
  const storage = getLocalStorage();
  if (storage) void startCheckoutProgress(store, storage);

  return store;
};
