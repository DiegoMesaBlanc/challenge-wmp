import { describe, expect, jest, test } from '@jest/globals';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithStore } from '../../testing/render-with-store';
import { productSelected } from '../features/catalog';
import type { Product } from '../features/catalog/types/product.types';
import type { CheckoutApi } from '../features/checkout/services/checkout-api/checkout-api.types';
import {
  checkoutRestored,
  paymentFailed,
} from '../features/checkout/state/checkout/checkout.actions';
import { App } from './app';

const watch: Product = {
  id: 'sport-watch',
  name: 'Sport watch',
  description: 'Tracks every run',
  priceInCents: 18_990_000,
  currency: 'COP',
  stock: 2,
  imageUrl: '/images/sport-watch.svg',
};

const checkoutApi: CheckoutApi = {
  getConfig: async () => ({
    fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
    currency: 'COP',
    paymentApiUrl: 'https://gateway.example/v1',
    publicKey: 'public-key',
  }),
  createTransaction: jest.fn<CheckoutApi['createTransaction']>(),
  pay: jest.fn<CheckoutApi['pay']>(),
  getTransaction: jest.fn<CheckoutApi['getTransaction']>(),
};

describe('App', () => {
  test('shows the store title and the products of the catalog', async () => {
    renderWithStore(<App />, { listProducts: async () => [watch] });

    expect(
      screen.getByRole('heading', { name: 'Store', level: 1 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Sport watch' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('opens the checkout for the chosen product and closes it again', async () => {
    const user = userEvent.setup();
    const listProducts = jest.fn(async () => [watch]);
    renderWithStore(<App />, { listProducts }, { checkoutApi });

    await user.click(
      await screen.findByRole('button', { name: 'Pay with credit card' }),
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // No payment was made, so the stock cannot have changed.
    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  test('forgets a saved product that is not in the catalog any more', async () => {
    const { store } = renderWithStore(<App />, {
      listProducts: async () => [watch],
    });
    store.dispatch(productSelected('discontinued'));

    await waitFor(() =>
      expect(store.getState().products.selectedProductId).toBeUndefined(),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('fetches the products again when it closes a purchase that was paid', async () => {
    const user = userEvent.setup();
    const listProducts = jest.fn(async () => [watch]);
    const { store } = renderWithStore(
      <App />,
      { listProducts },
      { checkoutApi },
    );
    await screen.findByRole('heading', { name: 'Sport watch' });
    store.dispatch(productSelected('sport-watch'));
    store.dispatch(checkoutRestored('6d5f14dd-7760-4b16-9ac8-a070c4fc754d'));

    await user.click(await screen.findByRole('button', { name: 'Close' }));

    await waitFor(() => expect(listProducts).toHaveBeenCalledTimes(2));
  });

  test('fetches the products again when a purchase fails because the stock changed', async () => {
    const user = userEvent.setup();
    const listProducts = jest.fn(async () => [watch]);
    const { store } = renderWithStore(
      <App />,
      { listProducts },
      { checkoutApi },
    );
    await screen.findByRole('heading', { name: 'Sport watch' });
    store.dispatch(productSelected('sport-watch'));
    await screen.findByText('Base fee');
    store.dispatch(paymentFailed('OUT_OF_STOCK'));

    await user.click(
      await screen.findByRole('button', { name: 'Back to products' }),
    );

    await waitFor(() => expect(listProducts).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
