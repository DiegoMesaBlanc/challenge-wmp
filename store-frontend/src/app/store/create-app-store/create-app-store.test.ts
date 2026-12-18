import { afterEach, describe, expect, jest, test } from '@jest/globals';

import { fetchAnswer } from '../../../../testing/fetch-answer';
import { fetchProducts } from '../../../features/catalog';
import { selectProductsErrorCode } from '../../../features/catalog/state/products/products.selectors';
import { selectCheckoutErrorCode } from '../../../features/checkout';
import { submitPayment } from '../../../features/checkout/state/checkout/checkout.actions';
import type { PaymentRequest } from '../../../features/checkout/types/payment-request.types';
import { API_TIMEOUT } from '../../../shared/api/api-timeouts/api-timeouts';
import { createAppStore } from './create-app-store';

const config = {
  apiUrl: 'https://api.example.com',
  gatewayOrigins: ['https://gateway.example.com'],
};

const request: PaymentRequest = {
  order: {
    productId: 'sport-watch',
    customer: {
      fullName: 'Ana Perez',
      email: 'ana@example.com',
      phone: '+573001234567',
    },
    delivery: { address: 'Calle 1 # 2-3', city: 'Cali', region: 'Valle' },
  },
  card: {
    number: '4242424242424242',
    cvc: '987',
    expMonth: '08',
    expYear: '30',
    holder: 'Ana Perez',
  },
  installments: 1,
};

const checkoutConfig = (paymentApiUrl: string) => ({
  fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  currency: 'COP',
  paymentApiUrl,
  publicKey: 'public-key',
});

// The backend answers its configuration and refuses everything else.
const backendWith = (paymentApiUrl: string) =>
  jest.fn(async (url: string, _init: RequestInit) =>
    url.endsWith('/checkout/config')
      ? fetchAnswer(200, checkoutConfig(paymentApiUrl))
      : fetchAnswer(503, { error: { code: 'SERVICE_BUSY' } }),
  );

const urlsOf = (fetchSpy: ReturnType<typeof backendWith>) =>
  fetchSpy.mock.calls.map(([url]) => url);

afterEach(() => {
  jest.useRealTimers();
  localStorage.clear();
});

describe('createAppStore', () => {
  test('sends the backend calls to the configured address', async () => {
    const fetchSpy = jest.fn(async (_url: string, _init: RequestInit) =>
      fetchAnswer(200, []),
    );
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    await createAppStore(config, false).dispatch(fetchProducts());

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.example.com/products',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  test('ends a backend call that never answers once the time limit has passed', async () => {
    jest.useFakeTimers();
    globalThis.fetch = jest.fn(
      () => new Promise(() => undefined),
    ) as unknown as typeof fetch;
    const store = createAppStore(config, false);

    const call = store.dispatch(fetchProducts());
    await jest.advanceTimersByTimeAsync(API_TIMEOUT.REQUEST_MS);
    await call;

    expect(selectProductsErrorCode(store.getState())).toBe('REQUEST_TIMEOUT');
  });

  test('does not open an order or read the card when the backend names a gateway that is not allowed', async () => {
    const fetchSpy = backendWith('https://other.example.net/v1');
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    const store = createAppStore(config, false);

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutErrorCode(store.getState())).toBe(
      'GATEWAY_NOT_ALLOWED',
    );
    expect(urlsOf(fetchSpy)).toEqual([
      'https://api.example.com/checkout/config',
    ]);
  });

  test('goes on to open the order when the gateway is an allowed one', async () => {
    const fetchSpy = backendWith('https://gateway.example.com/v1');
    globalThis.fetch = fetchSpy as unknown as typeof fetch;
    const store = createAppStore(config, false);

    await store.dispatch(submitPayment(request));

    expect(urlsOf(fetchSpy)).toContain('https://api.example.com/transactions');
    expect(selectCheckoutErrorCode(store.getState())).toBe('SERVICE_BUSY');
  });
});
