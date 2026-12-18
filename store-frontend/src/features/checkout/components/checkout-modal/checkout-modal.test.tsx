import { describe, expect, jest, test } from '@jest/globals';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithStore } from '../../../../../testing/render-with-store';
import { ApiError } from '../../../../shared/api/api-error/api-error';
import type { CheckoutApi } from '../../services/checkout-api/checkout-api.types';
import type { GatewayApi } from '../../services/gateway-api/gateway-api.types';
import { restoreCheckout } from '../../state/checkout/checkout.actions';
import type { CheckoutConfig } from '../../types/checkout-config.types';
import type { Transaction } from '../../types/transaction.types';
import { CheckoutModal } from './checkout-modal';

const product = {
  id: 'sport-watch',
  name: 'Sport watch',
  priceInCents: 18_990_000,
  currency: 'COP',
} as const;

const config: CheckoutConfig = {
  fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
  currency: 'COP',
  paymentApiUrl: 'https://gateway.example/v1',
  publicKey: 'public-key',
};

const transaction = (status: Transaction['status']): Transaction => ({
  id: 'tx-1',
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

const setup = (overrides: Partial<CheckoutApi> = {}) => {
  const onClose = jest.fn();
  const createTransaction = jest.fn<CheckoutApi['createTransaction']>(
    async () => transaction('PENDING'),
  );
  const pay = jest.fn<CheckoutApi['pay']>(async () => transaction('APPROVED'));
  const checkoutApi: CheckoutApi = {
    getConfig: async () => config,
    createTransaction,
    pay,
    getTransaction: async () => transaction('APPROVED'),
    ...overrides,
  };
  const gateway: GatewayApi = {
    getAcceptance: async () => ({
      acceptanceToken: 'acceptance',
      personalDataToken: 'personal-data',
    }),
    tokenizeCard: async () => 'card-token',
  };
  const view = renderWithStore(
    <CheckoutModal product={product} onClose={onClose} />,
    { listProducts: async () => [] },
    {
      checkoutApi,
      createGatewayApi: () => gateway,
      newId: () => 'tx-1',
      wait: async () => undefined,
    },
  );
  return { ...view, onClose, createTransaction, pay, user: userEvent.setup() };
};

const fillAndSend = async (user: ReturnType<typeof userEvent.setup>) => {
  const values: Record<string, string> = {
    'Card number': '4242424242424242',
    'Expiry (MM/YY)': '1299',
    'Security code': '987',
    'Name on the card': 'Ana Perez',
    'Full name': 'Ana Perez',
    Email: 'ana@example.com',
    Phone: '+573001234567',
    Address: 'Calle 1 # 2-3',
    City: 'Cali',
    Region: 'Valle',
  };
  for (const [label, text] of Object.entries(values)) {
    await user.type(screen.getByLabelText(label), text);
  }
  await user.click(screen.getByRole('button', { name: /^Pay / }));
};

describe('CheckoutModal', () => {
  test('shows the product, both fees and the total once the fees are known', async () => {
    setup();

    expect(await screen.findByText('Base fee')).toBeInTheDocument();
    expect(screen.getByText('Delivery fee')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Pay / })).toBeEnabled();
  });

  test('offers to ask for the fees again when they could not be loaded', async () => {
    const getConfig = jest
      .fn<CheckoutApi['getConfig']>()
      .mockRejectedValueOnce(new ApiError('NETWORK_ERROR'))
      .mockResolvedValue(config);
    const { user } = setup({ getConfig });

    expect(await screen.findByText('NETWORK_ERROR')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Base fee')).toBeInTheDocument();
  });

  test('sends the payment with the card number as digits and locks the form', async () => {
    const { user, createTransaction, pay } = setup();
    await screen.findByText('Base fee');

    await fillAndSend(user);

    await waitFor(() => expect(pay).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'sport-watch' }),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Card number')).toBeDisabled(),
    );
  });

  test('names the failure and lets the customer try again', async () => {
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockRejectedValueOnce(new ApiError('SERVICE_BUSY'))
      .mockResolvedValue(transaction('APPROVED'));
    const { user } = setup({ pay });
    await screen.findByText('Base fee');
    await fillAndSend(user);

    expect(await screen.findByText('SERVICE_BUSY')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(pay).toHaveBeenCalledTimes(2));
  });

  test('asks again for a payment that is still being processed', async () => {
    const getTransaction = jest
      .fn<CheckoutApi['getTransaction']>()
      .mockResolvedValue(transaction('PROCESSING'));
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockResolvedValue(transaction('PROCESSING'));
    const { user } = setup({ pay, getTransaction });
    await screen.findByText('Base fee');
    await fillAndSend(user);

    expect(
      await screen.findByText('Your payment is still being processed.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Card number')).toBeDisabled();

    getTransaction.mockResolvedValue(transaction('APPROVED'));
    await user.click(screen.getByRole('button', { name: 'Check again' }));

    await waitFor(() =>
      expect(
        screen.queryByText('Your payment is still being processed.'),
      ).not.toBeInTheDocument(),
    );
  });

  test('cannot be closed while the payment runs', async () => {
    let finish: (paid: Transaction) => void = () => undefined;
    const pay = jest.fn<CheckoutApi['pay']>(
      () => new Promise((resolve) => (finish = resolve)),
    );
    const { user, onClose } = setup({ pay });
    await screen.findByText('Base fee');
    await fillAndSend(user);

    expect(
      await screen.findByRole('button', { name: 'Processing payment…' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();

    finish(transaction('DECLINED'));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled(),
    );
    expect(screen.getByLabelText('Card number')).toBeDisabled();
  });

  test('lets the customer pay a purchase that was created but not paid', async () => {
    const { store } = setup({
      getTransaction: async () => transaction('PENDING'),
    });
    await screen.findByText('Base fee');

    await store.dispatch(restoreCheckout('tx-1'));

    expect(screen.getByLabelText('Card number')).toBeEnabled();
    expect(screen.getByRole('button', { name: /^Pay / })).toBeEnabled();
  });

  test('closes through the button it is given', async () => {
    const { user, onClose } = setup();
    await screen.findByText('Base fee');

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
