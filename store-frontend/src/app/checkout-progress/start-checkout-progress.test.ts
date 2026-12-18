import { describe, expect, jest, test } from '@jest/globals';

import {
  productSelected,
  productSelectionCleared,
  selectSelectedProductId,
} from '../../features/catalog';
import type { CheckoutApi } from '../../features/checkout/services/checkout-api/checkout-api.types';
import {
  checkoutReset,
  submitPayment,
} from '../../features/checkout/state/checkout/checkout.actions';
import { selectCheckoutTransaction } from '../../features/checkout/state/checkout/checkout.selectors';
import type { Transaction } from '../../features/checkout/types/transaction.types';
import type { KeyValueStorage } from '../persistence/persistence.types';
import { createStore } from '../store/store';
import { startCheckoutProgress } from './start-checkout-progress';

const KEY = 'store.checkout.progress';
const ID = '0b8f3c2e-4d1a-4f6b-9c3d-2a1e5b7c9d10';

const approved: Transaction = {
  id: ID,
  status: 'APPROVED',
  productId: 'sport-watch',
  quantity: 1,
  amounts: {
    productInCents: 18_990_000,
    baseFeeInCents: 300_000,
    deliveryFeeInCents: 1_000_000,
    totalInCents: 20_290_000,
    currency: 'COP',
  },
  customerId: 'customer-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const request = {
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

const createStorage = (initial?: string) => {
  const data = new Map<string, string>(
    initial === undefined ? [] : [[KEY, initial]],
  );
  const storage: KeyValueStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return { data, storage };
};

const setup = () => {
  const checkoutApi = {
    getConfig: jest.fn<CheckoutApi['getConfig']>(async () => ({
      fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
      currency: 'COP',
      paymentApiUrl: 'https://gateway.example/v1',
      publicKey: 'public-key',
    })),
    createTransaction: jest.fn<CheckoutApi['createTransaction']>(async () => ({
      ...approved,
      status: 'PENDING',
    })),
    pay: jest.fn<CheckoutApi['pay']>(async () => approved),
    getTransaction: jest.fn<CheckoutApi['getTransaction']>(
      async () => approved,
    ),
  };
  const store = createStore({
    catalogApi: { listProducts: async () => [] },
    checkoutApi,
    createGatewayApi: () => ({
      getAcceptance: async () => ({
        acceptanceToken: 'a',
        personalDataToken: 'p',
      }),
      tokenizeCard: async () => 'card-token',
    }),
    newId: () => ID,
    wait: async () => undefined,
  });
  return { store, checkoutApi };
};

describe('startCheckoutProgress', () => {
  test('brings back the chosen product and the purchase that a refresh interrupted', async () => {
    const { store, checkoutApi } = setup();
    const { storage } = createStorage(
      JSON.stringify({ transactionId: ID, productId: 'sport-watch' }),
    );

    await startCheckoutProgress(store, storage);

    expect(selectSelectedProductId(store.getState())).toBe('sport-watch');
    expect(checkoutApi.getTransaction).toHaveBeenCalledWith(ID);
    expect(selectCheckoutTransaction(store.getState())).toEqual(approved);
  });

  test('brings back only the product when no purchase had started', async () => {
    const { store, checkoutApi } = setup();
    const { storage } = createStorage(
      JSON.stringify({ productId: 'sport-watch' }),
    );

    await startCheckoutProgress(store, storage);

    expect(selectSelectedProductId(store.getState())).toBe('sport-watch');
    expect(checkoutApi.getTransaction).not.toHaveBeenCalled();
  });

  test.each([
    ['nothing saved', undefined],
    ['text that is not json', 'not json'],
    ['an empty object', '{}'],
    ['a list', '[]'],
    [
      'a purchase id that is not a uuid',
      JSON.stringify({ transactionId: '../admin' }),
    ],
    [
      'a product id that is not an id',
      JSON.stringify({ productId: '../../x' }),
    ],
    ['an id of the wrong type', JSON.stringify({ transactionId: 42 })],
  ])('asks nothing and selects nothing for %s', async (_, saved) => {
    const { store, checkoutApi } = setup();
    const { storage } = createStorage(saved);

    await startCheckoutProgress(store, storage);

    expect(selectSelectedProductId(store.getState())).toBeUndefined();
    expect(checkoutApi.getTransaction).not.toHaveBeenCalled();
  });

  test('keeps the ids of the purchase as it goes and nothing about the card', async () => {
    const { store } = setup();
    const { data, storage } = createStorage();
    await startCheckoutProgress(store, storage);

    store.dispatch(productSelected('sport-watch'));
    expect(JSON.parse(data.get(KEY) ?? '')).toEqual({
      productId: 'sport-watch',
    });

    await store.dispatch(submitPayment(request));

    const kept = data.get(KEY) ?? '';
    expect(JSON.parse(kept)).toEqual({
      transactionId: ID,
      productId: 'sport-watch',
    });
    expect(kept).not.toContain(request.card.number);
    expect(kept).not.toContain(request.card.cvc);
    expect(kept).not.toContain('ana@example.com');
  });

  test('forgets the progress when the purchase is closed', async () => {
    const { store } = setup();
    const { data, storage } = createStorage();
    await startCheckoutProgress(store, storage);
    store.dispatch(productSelected('sport-watch'));
    await store.dispatch(submitPayment(request));

    store.dispatch(productSelectionCleared());
    store.dispatch(checkoutReset());

    expect(data.has(KEY)).toBe(false);
  });
});
