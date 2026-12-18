import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import { App } from './app/app';
import { ErrorBoundary } from './app/error-boundary/error-boundary';
import { startCheckoutProgress } from './app/checkout-progress/start-checkout-progress';
import { getLocalStorage } from './app/persistence/persistence';
import { createStore } from './app/store/store';
import './app/styles/global.css';
import { createCatalogApi } from './features/catalog';
import {
  createCheckoutApi,
  createGatewayApi,
  readGatewayClientOptions,
} from './features/checkout';
import { readApiBaseUrl } from './shared/api/api-base-url/api-base-url';
import { createHttpClient } from './shared/api/http-client/http-client';
import { API_TIMEOUT } from './shared/api/api-timeouts/api-timeouts';
import { ConfigError } from './shared/config/config-error/config-error';

const container = document.getElementById('root');
if (!container) throw new ConfigError('The page has no root element');

// Composition root: the only place that builds the real clients.
const client = createHttpClient({
  baseUrl: readApiBaseUrl(import.meta.env.VITE_API_URL),
  timeoutMs: API_TIMEOUT.REQUEST_MS,
});
const store = createStore(
  {
    catalogApi: createCatalogApi(client),
    checkoutApi: createCheckoutApi(client),
    createGatewayApi: (config) =>
      createGatewayApi({
        client: createHttpClient(readGatewayClientOptions(config)),
        publicKey: config.publicKey,
      }),
    newId: () => crypto.randomUUID(),
    wait: (milliseconds) =>
      new Promise((resolve) => setTimeout(resolve, milliseconds)),
  },
  import.meta.env.DEV,
);

// A refresh in the middle of a purchase picks it up again.
const storage = getLocalStorage();
if (storage) void startCheckoutProgress(store, storage);

createRoot(container).render(
  <ErrorBoundary>
    <Provider store={store}>
      <App />
    </Provider>
  </ErrorBoundary>,
);
