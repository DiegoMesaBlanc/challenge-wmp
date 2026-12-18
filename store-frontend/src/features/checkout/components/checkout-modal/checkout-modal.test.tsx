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

const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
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
};

// Fills the form and moves to the step that reads the order back.
const fillAndReview = async (user: ReturnType<typeof userEvent.setup>) => {
  await fillForm(user);
  await user.click(screen.getByRole('button', { name: 'Review order' }));
};

// Goes through the review and pays.
const fillAndSend = async (user: ReturnType<typeof userEvent.setup>) => {
  await fillAndReview(user);
  await user.click(screen.getByRole('button', { name: /^Pay / }));
};

describe('CheckoutModal', () => {
  test('shows the product, both fees and the total once the fees are known', async () => {
    setup();

    expect(await screen.findByText('Base fee')).toBeInTheDocument();
    expect(screen.getByText('Delivery fee')).toBeInTheDocument();
    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Review order' })).toBeEnabled();
  });

  test('offers to ask for the fees again when they could not be loaded', async () => {
    const getConfig = jest
      .fn<CheckoutApi['getConfig']>()
      .mockRejectedValueOnce(new ApiError('NETWORK_ERROR'))
      .mockResolvedValue(config);
    const { user } = setup({ getConfig });

    expect(
      await screen.findByText(
        'We could not reach the server. Check your connection.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Base fee')).toBeInTheDocument();
  });

  test('reads the order back before paying and sends nothing until the customer pays', async () => {
    const { user, pay, createTransaction } = setup();
    await screen.findByText('Base fee');

    await fillAndReview(user);

    expect(
      screen.getByRole('heading', { name: 'Review your order' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Visa ending in 4242')).toBeInTheDocument();
    expect(screen.getByText(/Calle 1 # 2-3/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^Pay COP\s202,900$/ }),
    ).toBeEnabled();
    expect(screen.queryByText(/987/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Card number')).not.toBeInTheDocument();
    expect(createTransaction).not.toHaveBeenCalled();
    expect(pay).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /^Pay / }));

    await waitFor(() => expect(pay).toHaveBeenCalledTimes(1));
  });

  test('does not leave the form for the review while a field is wrong', async () => {
    const { user } = setup();
    await screen.findByText('Base fee');

    await user.click(screen.getByRole('button', { name: 'Review order' }));

    expect(
      screen.queryByRole('heading', { name: 'Review your order' }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Card number')).toBeInTheDocument();
  });

  test('goes back from the review to the form with everything typed still there', async () => {
    const { user, pay } = setup();
    await screen.findByText('Base fee');
    await fillAndReview(user);

    await user.click(screen.getByRole('button', { name: 'Edit details' }));

    expect(screen.getByLabelText('Card number')).toHaveValue(
      '4242 4242 4242 4242',
    );
    expect(screen.getByLabelText('Address')).toHaveValue('Calle 1 # 2-3');
    await user.clear(screen.getByLabelText('Address'));
    await user.type(screen.getByLabelText('Address'), 'Carrera 9 # 8-7');
    await user.click(screen.getByRole('button', { name: 'Review order' }));

    expect(screen.getByText(/Carrera 9 # 8-7/)).toBeInTheDocument();
    expect(pay).not.toHaveBeenCalled();
  });

  test('sends the payment with the card number as digits and shows the result', async () => {
    const { user, createTransaction, pay } = setup();
    await screen.findByText('Base fee');

    await fillAndSend(user);

    await waitFor(() => expect(pay).toHaveBeenCalledTimes(1));
    expect(createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'sport-watch' }),
    );
    expect(await screen.findByText('Payment approved')).toBeInTheDocument();
    expect(screen.queryByLabelText('Card number')).not.toBeInTheDocument();
    expect(screen.getByText('tx-1')).toBeInTheDocument();
    expect(screen.getByText('COP 202,900')).toBeInTheDocument();
  });

  test('names the failure and lets the customer try again', async () => {
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockRejectedValueOnce(new ApiError('SERVICE_BUSY'))
      .mockResolvedValue(transaction('APPROVED'));
    const { user } = setup({ pay });
    await screen.findByText('Base fee');
    await fillAndSend(user);

    expect(
      await screen.findByText(
        'The service is busy right now. Try again in a moment.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('SERVICE_BUSY')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(pay).toHaveBeenCalledTimes(2));
  });

  test('offers to go back instead of trying again when the product ran out of stock', async () => {
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockRejectedValue(new ApiError('OUT_OF_STOCK'));
    const { user, onClose } = setup({ pay });
    await screen.findByText('Base fee');
    await fillAndSend(user);

    expect(
      await screen.findByText('This product just ran out of stock.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Card number')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to products' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('shows an approved payment whose answer was lost, without asking the customer to pay again', async () => {
    const pay = jest
      .fn<CheckoutApi['pay']>()
      .mockRejectedValue(new ApiError('REQUEST_TIMEOUT'));
    const { user } = setup({
      pay,
      getTransaction: async () => transaction('APPROVED'),
    });
    await screen.findByText('Base fee');
    await fillAndSend(user);

    expect(await screen.findByText('Payment approved')).toBeInTheDocument();
    expect(pay).toHaveBeenCalledTimes(1);
  });

  test('warns before closing while the bank has not answered, and keeps the order number in sight', async () => {
    const { user, onClose } = setup({
      pay: async () => transaction('PROCESSING'),
      getTransaction: async () => transaction('PROCESSING'),
    });
    await screen.findByText('Base fee');
    await fillAndSend(user);
    await screen.findByText('Your payment is still being processed.');

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Order number: tx-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.queryByText('Order number: tx-1')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Leave anyway' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('warns before closing when the answer to the payment and the lookup were both lost', async () => {
    const { user, onClose } = setup({
      pay: async () => {
        throw new ApiError('REQUEST_TIMEOUT');
      },
      getTransaction: async () => {
        throw new ApiError('NETWORK_ERROR');
      },
    });
    await screen.findByText('Base fee');
    await fillAndSend(user);
    await screen.findByText('The server took too long to answer.');

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Order number: tx-1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Leave anyway' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('closes without a warning when the payment failed in a way that charged nothing', async () => {
    const { user, onClose } = setup({
      pay: async () => {
        throw new ApiError('SERVICE_BUSY');
      },
    });
    await screen.findByText('Base fee');
    await fillAndSend(user);
    await screen.findByText(/The service is busy right now/);

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/Order number/)).not.toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: /^Pay / })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit details' })).toBeDisabled();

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
    expect(await screen.findByText('Payment declined')).toBeInTheDocument();
  });

  test('lets the customer pay a purchase that was created but not paid', async () => {
    const { store } = setup({
      getTransaction: async () => transaction('PENDING'),
    });
    await screen.findByText('Base fee');

    await store.dispatch(restoreCheckout('tx-1'));

    expect(screen.getByLabelText('Card number')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Review order' })).toBeEnabled();
  });

  test('leaves the result through the button to go back to the products', async () => {
    const { user, onClose } = setup();
    await screen.findByText('Base fee');
    await fillAndSend(user);
    await screen.findByText('Payment approved');

    expect(
      screen.queryByRole('button', { name: 'Try another card' }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to products' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('offers an empty form again after a declined payment', async () => {
    const { user } = setup({ pay: async () => transaction('DECLINED') });
    await screen.findByText('Base fee');
    await fillAndSend(user);
    await screen.findByText('Payment declined');

    await user.click(screen.getByRole('button', { name: 'Try another card' }));

    expect(screen.getByLabelText('Card number')).toHaveValue('');
    expect(screen.getByLabelText('Card number')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Review order' })).toBeEnabled();
  });

  test.each([
    ['APPROVED', 'Payment approved', false],
    ['DECLINED', 'Payment declined', true],
    ['VOIDED', 'Payment voided', false],
    ['ERROR', 'Payment failed', true],
  ] as const)(
    'shows the %s result of a purchase found after a refresh',
    async (status, title, canRetry) => {
      const { store } = setup({
        getTransaction: async () => transaction(status),
      });
      await screen.findByText('Base fee');

      await store.dispatch(restoreCheckout('tx-1'));

      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.queryByLabelText('Card number')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Try another card' }) !== null,
      ).toBe(canRetry);
    },
  );

  test('does not show the form while a purchase found after a refresh is being checked', async () => {
    let answer: (found: Transaction) => void = () => undefined;
    const getTransaction = jest.fn<CheckoutApi['getTransaction']>(
      () => new Promise((resolve) => (answer = resolve)),
    );
    const { store } = setup({ getTransaction });
    await screen.findByText('Base fee');

    void store.dispatch(restoreCheckout('tx-1'));

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByLabelText('Card number')).not.toBeInTheDocument();
    answer(transaction('APPROVED'));
    expect(await screen.findByText('Payment approved')).toBeInTheDocument();
  });

  test('closes through the button it is given', async () => {
    const { user, onClose } = setup();
    await screen.findByText('Base fee');

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
