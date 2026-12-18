import { describe, expect, jest, test } from '@jest/globals';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithStore } from '../../../../../testing/render-with-store';
import { ApiError } from '../../../../shared/api/api-error/api-error';
import type { CatalogApi } from '../../services/catalog-api/catalog-api.types';
import type { Product } from '../../types/product.types';
import { ProductList } from './product-list';

const keyboard: Product = {
  id: 'mechanical-keyboard',
  name: 'Mechanical keyboard',
  description: 'Tactile switches',
  priceInCents: 34_900_000,
  currency: 'COP',
  stock: 5,
  imageUrl: '/images/mechanical-keyboard.svg',
};

describe('ProductList', () => {
  test('shows a loading message and then the products', async () => {
    renderWithStore(<ProductList />, { listProducts: async () => [keyboard] });

    expect(screen.getByText('Loading products…')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Mechanical keyboard' }),
    ).toBeInTheDocument();
  });

  test('keeps the product the customer wants to pay for', async () => {
    const { store } = renderWithStore(<ProductList />, {
      listProducts: async () => [keyboard],
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'Pay with credit card' }),
    );

    expect(store.getState().products.selectedProductId).toBe(
      'mechanical-keyboard',
    );
  });

  test('says so when there are no products', async () => {
    renderWithStore(<ProductList />, { listProducts: async () => [] });

    expect(
      await screen.findByText('There are no products yet.'),
    ).toBeInTheDocument();
  });

  test('names the failure and loads again when the customer tries again', async () => {
    const listProducts = jest
      .fn<CatalogApi['listProducts']>()
      .mockRejectedValueOnce(new ApiError('REQUEST_TIMEOUT'))
      .mockResolvedValueOnce([keyboard]);
    renderWithStore(<ProductList />, { listProducts });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not load the products.',
    );
    expect(
      screen.getByText('The server took too long to answer.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('REQUEST_TIMEOUT')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { name: 'Mechanical keyboard' }),
    ).toBeInTheDocument();
    expect(listProducts).toHaveBeenCalledTimes(2);
  });
});
