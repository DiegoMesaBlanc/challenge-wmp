import { configureStore, type Middleware } from '@reduxjs/toolkit';
import { describe, expect, jest, test } from '@jest/globals';

import { ApiError } from '../../../../shared/api/api-error/api-error';
import { CHECKOUT_ERROR } from '../../constants/checkout-error/checkout-error';
import { CHECKOUT_SETTINGS } from '../../constants/checkout-settings/checkout-settings';
import type { CheckoutApi } from '../../services/checkout-api/checkout-api.types';
import type { GatewayApi } from '../../services/gateway-api/gateway-api.types';
import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { PaymentRequest } from '../../types/payment-request.types';
import type { Transaction } from '../../types/transaction.types';
import {
  checkoutReset,
  fetchCheckoutConfig,
  pollTransaction,
  restoreCheckout,
  submitPayment,
} from './checkout.actions';
import { checkoutReducer } from './checkout.reducer';
import {
  selectCheckoutConfig,
  selectCheckoutConfigErrorCode,
  selectCheckoutConfigStatus,
  selectCheckoutErrorCode,
  selectCheckoutStatus,
  selectCheckoutTransaction,
  selectCheckoutTransactionId,
} from './checkout.selectors';
import { isSavedTransactionId } from './checkout-snapshot';
import type { CheckoutServices } from './checkout.types';

const config: CheckoutConfig = {
  fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  currency: 'COP',
  paymentApiUrl: 'https://gateway.example/v1',
  publicKey: 'public-key',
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

const transaction = (
  status: Transaction['status'],
  id = 'tx-1',
): Transaction => ({
  id,
  status,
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
});

// Every service is a fake the test can inspect; none of them waits for real.
const setup = (overrides: Partial<CheckoutApi> = {}) => {
  const checkoutApi = {
    getConfig: jest.fn<CheckoutApi['getConfig']>(async () => config),
    createTransaction: jest.fn<CheckoutApi['createTransaction']>(async () =>
      transaction('PENDING'),
    ),
    pay: jest.fn<CheckoutApi['pay']>(async () => transaction('APPROVED')),
    getTransaction: jest.fn<CheckoutApi['getTransaction']>(async () =>
      transaction('APPROVED'),
    ),
    ...overrides,
  };
  const gateway = {
    getAcceptance: jest.fn<GatewayApi['getAcceptance']>(async () => ({
      acceptanceToken: 'acceptance',
      personalDataToken: 'personal-data',
    })),
    tokenizeCard: jest.fn<GatewayApi['tokenizeCard']>(async () => 'card-token'),
  };
  let ids = 0;
  const services: CheckoutServices = {
    checkoutApi,
    createGatewayApi: jest.fn(() => gateway),
    newId: () => {
      ids += 1;
      return `tx-${ids}`;
    },
    wait: jest.fn(async () => undefined),
  };
  // Writes down every action that reaches the reducers.
  const seen: unknown[] = [];
  const recordActions: Middleware = () => (next) => (action) => {
    seen.push(action);
    return next(action);
  };
  const store = configureStore({
    reducer: { checkout: checkoutReducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: services } }).concat(
        recordActions,
      ),
  });
  return { store, services, checkoutApi, gateway, seen };
};

describe('checkout configuration', () => {
  test('starts empty and keeps the configuration the backend sends', async () => {
    const { store } = setup();
    expect(selectCheckoutConfig(store.getState())).toBeUndefined();
    expect(selectCheckoutStatus(store.getState())).toBe('idle');

    const pending = store.dispatch(fetchCheckoutConfig());
    expect(selectCheckoutConfigStatus(store.getState())).toBe('loading');
    await pending;

    expect(selectCheckoutConfigStatus(store.getState())).toBe('succeeded');
    expect(selectCheckoutConfig(store.getState())).toEqual(config);
  });

  test('keeps the error code when the backend fails', async () => {
    const { store } = setup({
      getConfig: async () => {
        throw new ApiError('SERVICE_BUSY', 503);
      },
    });

    await store.dispatch(fetchCheckoutConfig());

    expect(selectCheckoutConfigStatus(store.getState())).toBe('failed');
    expect(selectCheckoutConfigErrorCode(store.getState())).toBe(
      'SERVICE_BUSY',
    );
  });
});

describe('paying', () => {
  test('creates the order, tokenizes the card, pays and keeps the approved result', async () => {
    const { store, checkoutApi, gateway, services } = setup();

    await store.dispatch(submitPayment(request));

    expect(checkoutApi.createTransaction).toHaveBeenCalledWith({
      ...request.order,
      transactionId: 'tx-1',
    });
    expect(services.createGatewayApi).toHaveBeenCalledWith(config);
    expect(gateway.tokenizeCard).toHaveBeenCalledWith(request.card);
    expect(checkoutApi.pay).toHaveBeenCalledWith('tx-1', {
      cardToken: 'card-token',
      acceptanceToken: 'acceptance',
      personalDataToken: 'personal-data',
      installments: 1,
    });
    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'APPROVED',
    );
    expect(selectCheckoutTransactionId(store.getState())).toBe('tx-1');
  });

  test('never keeps the card in the state', async () => {
    const { store } = setup();

    await store.dispatch(submitPayment(request));

    const kept = JSON.stringify(store.getState());
    expect(kept).not.toContain(request.card.number);
    expect(kept).not.toContain(request.card.cvc);
  });

  test('never puts the card in an action, whether the payment goes through or fails', async () => {
    const approved = setup();
    const refused = setup();
    refused.gateway.tokenizeCard.mockRejectedValueOnce(
      new ApiError('GATEWAY_REJECTED', 422),
    );

    await approved.store.dispatch(submitPayment(request));
    await refused.store.dispatch(submitPayment(request));

    for (const { seen } of [approved, refused]) {
      // The spy saw the whole payment, so the check below means something.
      expect(seen).toContainEqual(
        expect.objectContaining({ type: 'checkout/orderCreated' }),
      );
      const written = JSON.stringify(seen);
      expect(written).not.toContain(request.card.number);
      expect(written).not.toContain(request.card.cvc);
    }
  });

  test('opens one order when the pay button is pressed twice in a row', async () => {
    const { store, checkoutApi } = setup();

    await Promise.all([
      store.dispatch(submitPayment(request)),
      store.dispatch(submitPayment(request)),
    ]);

    expect(checkoutApi.createTransaction).toHaveBeenCalledTimes(1);
    expect(checkoutApi.pay).toHaveBeenCalledTimes(1);
  });

  test('keeps a declined payment as a finished purchase with its reason', async () => {
    const declined = {
      ...transaction('DECLINED'),
      statusReason: 'Card declined',
    };
    const { store } = setup({ pay: async () => declined });

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
    expect(selectCheckoutTransaction(store.getState())).toEqual(declined);
  });

  test('asks again while the bank is processing and stops at the final answer', async () => {
    const getTransaction = jest
      .fn<CheckoutApi['getTransaction']>()
      .mockResolvedValueOnce(transaction('PROCESSING'))
      .mockResolvedValueOnce(transaction('PROCESSING'))
      .mockResolvedValueOnce(transaction('APPROVED'));
    const { store, services } = setup({
      pay: async () => transaction('PROCESSING'),
      getTransaction,
    });

    await store.dispatch(submitPayment(request));

    expect(getTransaction).toHaveBeenCalledTimes(3);
    expect(services.wait).toHaveBeenCalledTimes(2);
    expect(services.wait).toHaveBeenCalledWith(
      CHECKOUT_SETTINGS.POLL_INTERVAL_MS,
    );
    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'APPROVED',
    );
  });

  test('stops asking when the attempts are spent, and the customer can check again', async () => {
    const getTransaction = jest
      .fn<CheckoutApi['getTransaction']>()
      .mockResolvedValue(transaction('PROCESSING'));
    const { store, services } = setup({
      pay: async () => transaction('PROCESSING'),
      getTransaction,
    });

    await store.dispatch(submitPayment(request));

    expect(getTransaction).toHaveBeenCalledTimes(
      CHECKOUT_SETTINGS.POLL_MAX_ATTEMPTS,
    );
    expect(services.wait).toHaveBeenCalledTimes(
      CHECKOUT_SETTINGS.POLL_MAX_ATTEMPTS - 1,
    );
    expect(selectCheckoutStatus(store.getState())).toBe('failed');
    expect(selectCheckoutErrorCode(store.getState())).toBe(
      CHECKOUT_ERROR.STILL_PROCESSING,
    );
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'PROCESSING',
    );

    getTransaction.mockResolvedValue(transaction('APPROVED'));
    await store.dispatch(pollTransaction('tx-1'));

    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'APPROVED',
    );
  });

  test('does not pay a transaction that is already being processed', async () => {
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockResolvedValue(transaction('PROCESSING'));
    const createTransaction = jest
      .fn<CheckoutApi['createTransaction']>()
      .mockResolvedValue(transaction('PENDING'));
    const { store } = setup({
      pay,
      createTransaction,
      getTransaction: async () => transaction('PROCESSING'),
    });
    await store.dispatch(submitPayment(request));
    pay.mockClear();
    createTransaction.mockClear();

    await store.dispatch(submitPayment(request));

    expect(pay).not.toHaveBeenCalled();
    expect(createTransaction).not.toHaveBeenCalled();
  });

  test('keeps the unpaid order when the card is rejected and reuses it on the next try', async () => {
    const { store, checkoutApi, gateway } = setup();
    gateway.tokenizeCard.mockRejectedValueOnce(
      new ApiError('GATEWAY_REJECTED', 422),
    );

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutStatus(store.getState())).toBe('failed');
    expect(selectCheckoutErrorCode(store.getState())).toBe('GATEWAY_REJECTED');
    expect(checkoutApi.pay).not.toHaveBeenCalled();

    await store.dispatch(submitPayment(request));

    expect(checkoutApi.createTransaction).toHaveBeenCalledTimes(1);
    expect(checkoutApi.pay).toHaveBeenCalledTimes(1);
    expect(selectCheckoutErrorCode(store.getState())).toBeUndefined();
    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
  });

  test.each([
    [
      'the address',
      { delivery: { ...request.order.delivery, address: 'Otra 5' } },
    ],
    ['the product', { productId: 'wireless-headphones' }],
  ])(
    'leaves the unpaid order behind and opens a new one when %s changes',
    async (_, change) => {
      const { store, checkoutApi, gateway } = setup();
      gateway.tokenizeCard.mockRejectedValueOnce(
        new ApiError('GATEWAY_REJECTED', 422),
      );
      await store.dispatch(submitPayment(request));

      await store.dispatch(
        submitPayment({ ...request, order: { ...request.order, ...change } }),
      );

      expect(checkoutApi.createTransaction).toHaveBeenCalledTimes(2);
      expect(checkoutApi.createTransaction).toHaveBeenLastCalledWith({
        ...request.order,
        ...change,
        transactionId: 'tx-2',
      });
      expect(checkoutApi.pay).toHaveBeenCalledTimes(1);
    },
  );

  test('keeps the code the backend gives when it refuses the payment', async () => {
    const { store } = setup({
      pay: async () => {
        throw new ApiError('OUT_OF_STOCK', 409);
      },
    });

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutStatus(store.getState())).toBe('failed');
    expect(selectCheckoutErrorCode(store.getState())).toBe('OUT_OF_STOCK');
  });

  test('opens no order and reads no card when the gateway is not an allowed one', async () => {
    const { store, services, checkoutApi, gateway } = setup();
    jest.mocked(services.createGatewayApi).mockImplementationOnce(() => {
      throw new ApiError('GATEWAY_NOT_ALLOWED');
    });

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutStatus(store.getState())).toBe('failed');
    expect(selectCheckoutErrorCode(store.getState())).toBe(
      'GATEWAY_NOT_ALLOWED',
    );
    expect(checkoutApi.createTransaction).not.toHaveBeenCalled();
    expect(gateway.tokenizeCard).not.toHaveBeenCalled();
  });

  test('does not ask for the transaction when the backend refuses the payment', async () => {
    const { store, checkoutApi } = setup({
      pay: async () => {
        throw new ApiError('OUT_OF_STOCK', 409);
      },
    });

    await store.dispatch(submitPayment(request));

    expect(checkoutApi.getTransaction).not.toHaveBeenCalled();
  });

  test.each(['REQUEST_TIMEOUT', 'NETWORK_ERROR', 'INVALID_RESPONSE'])(
    'asks the backend what happened when the payment answer is lost (%s) and shows an approved payment',
    async (code) => {
      const getTransaction = jest
        .fn<CheckoutApi['getTransaction']>()
        .mockResolvedValue(transaction('APPROVED'));
      const { store } = setup({
        pay: async () => {
          throw new ApiError(code);
        },
        getTransaction,
      });

      await store.dispatch(submitPayment(request));

      expect(getTransaction).toHaveBeenCalledWith('tx-1');
      expect(selectCheckoutTransaction(store.getState())?.status).toBe(
        'APPROVED',
      );
      expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
      expect(selectCheckoutErrorCode(store.getState())).toBeUndefined();
    },
  );

  test('keeps asking when the bank is still working after a lost payment answer', async () => {
    const getTransaction = jest
      .fn<CheckoutApi['getTransaction']>()
      .mockResolvedValueOnce(transaction('PROCESSING'))
      .mockResolvedValueOnce(transaction('DECLINED'));
    const { store } = setup({
      pay: async () => {
        throw new ApiError('REQUEST_TIMEOUT');
      },
      getTransaction,
    });

    await store.dispatch(submitPayment(request));

    expect(getTransaction).toHaveBeenCalledTimes(2);
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'DECLINED',
    );
    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
  });

  test('shows the lost answer as a failure when the payment never reached the backend', async () => {
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockRejectedValueOnce(new ApiError('REQUEST_TIMEOUT'))
      .mockResolvedValue(transaction('APPROVED'));
    const { store, checkoutApi } = setup({
      pay,
      getTransaction: async () => transaction('PENDING'),
    });

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutStatus(store.getState())).toBe('failed');
    expect(selectCheckoutErrorCode(store.getState())).toBe('REQUEST_TIMEOUT');

    // The customer tries again: the same transaction is paid, not a new one.
    await store.dispatch(submitPayment(request));

    expect(checkoutApi.createTransaction).toHaveBeenCalledTimes(1);
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'APPROVED',
    );
  });

  test('keeps the first failure when the transaction cannot be asked for either', async () => {
    const { store } = setup({
      pay: async () => {
        throw new ApiError('REQUEST_TIMEOUT');
      },
      getTransaction: async () => {
        throw new ApiError('NETWORK_ERROR');
      },
    });

    await store.dispatch(submitPayment(request));

    expect(selectCheckoutStatus(store.getState())).toBe('failed');
    expect(selectCheckoutErrorCode(store.getState())).toBe('REQUEST_TIMEOUT');
  });

  test('sends the same transaction id again when the answer to its creation was lost', async () => {
    const createTransaction = jest
      .fn<CheckoutApi['createTransaction']>()
      .mockRejectedValueOnce(new ApiError('REQUEST_TIMEOUT'))
      .mockResolvedValue(transaction('PENDING'));
    const { store, services } = setup({ createTransaction });
    const newId = jest.spyOn(services, 'newId');

    await store.dispatch(submitPayment(request));
    expect(selectCheckoutErrorCode(store.getState())).toBe('REQUEST_TIMEOUT');
    await store.dispatch(submitPayment(request));

    expect(createTransaction).toHaveBeenCalledTimes(2);
    expect(createTransaction).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ transactionId: 'tx-1' }),
    );
    expect(createTransaction).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ transactionId: 'tx-1' }),
    );
    expect(newId).toHaveBeenCalledTimes(1);
    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
  });

  test('picks a new transaction id when the order changes after a lost creation answer', async () => {
    const createTransaction = jest
      .fn<CheckoutApi['createTransaction']>()
      .mockRejectedValueOnce(new ApiError('REQUEST_TIMEOUT'))
      .mockResolvedValue(transaction('PENDING'));
    const { store } = setup({ createTransaction });
    await store.dispatch(submitPayment(request));

    await store.dispatch(
      submitPayment({
        ...request,
        order: {
          ...request.order,
          delivery: { ...request.order.delivery, address: 'Otra 5' },
        },
      }),
    );

    expect(createTransaction).toHaveBeenLastCalledWith(
      expect.objectContaining({ transactionId: 'tx-2' }),
    );
  });

  test('asks the backend for the configuration when it was not loaded yet', async () => {
    const { store, checkoutApi } = setup();

    await store.dispatch(submitPayment(request));

    expect(checkoutApi.getConfig).toHaveBeenCalledTimes(1);
  });

  test('uses the configuration already loaded and starts a new order after a finished one', async () => {
    const { store, checkoutApi } = setup();
    await store.dispatch(fetchCheckoutConfig());
    await store.dispatch(submitPayment(request));

    await store.dispatch(submitPayment(request));

    expect(checkoutApi.getConfig).toHaveBeenCalledTimes(1);
    expect(checkoutApi.createTransaction).toHaveBeenCalledTimes(2);
    expect(checkoutApi.createTransaction).toHaveBeenLastCalledWith({
      ...request.order,
      transactionId: 'tx-2',
    });
  });
});

describe('resuming and resetting', () => {
  test('loads the purchase again from the saved id', async () => {
    const { store, checkoutApi } = setup();

    await store.dispatch(restoreCheckout('tx-9'));

    expect(checkoutApi.getTransaction).toHaveBeenCalledWith('tx-9');
    expect(selectCheckoutTransaction(store.getState())?.status).toBe(
      'APPROVED',
    );
    expect(selectCheckoutStatus(store.getState())).toBe('succeeded');
  });

  test('keeps the id and the error when the purchase cannot be found', async () => {
    const { store } = setup({
      getTransaction: async () => {
        throw new ApiError('TRANSACTION_NOT_FOUND', 404);
      },
    });

    await store.dispatch(restoreCheckout('tx-9'));

    expect(selectCheckoutTransactionId(store.getState())).toBe('tx-9');
    expect(selectCheckoutErrorCode(store.getState())).toBe(
      'TRANSACTION_NOT_FOUND',
    );
  });

  test('forgets the purchase but keeps the fees when it starts over', async () => {
    const { store } = setup();
    await store.dispatch(fetchCheckoutConfig());
    await store.dispatch(submitPayment(request));

    store.dispatch(checkoutReset());

    expect(selectCheckoutTransactionId(store.getState())).toBeUndefined();
    expect(selectCheckoutTransaction(store.getState())).toBeUndefined();
    expect(selectCheckoutStatus(store.getState())).toBe('idle');
    expect(selectCheckoutConfig(store.getState())).toEqual(config);
  });

  test('accepts only an id that looks like a saved transaction id', () => {
    expect(isSavedTransactionId('0b8f3c2e-4d1a-4f6b-9c3d-2a1e5b7c9d10')).toBe(
      true,
    );
    expect(isSavedTransactionId('')).toBe(false);
    expect(isSavedTransactionId('../admin')).toBe(false);
    expect(isSavedTransactionId('no-such-purchase-0001')).toBe(false);
    expect(isSavedTransactionId(42)).toBe(false);
    expect(isSavedTransactionId(null)).toBe(false);
  });
});
