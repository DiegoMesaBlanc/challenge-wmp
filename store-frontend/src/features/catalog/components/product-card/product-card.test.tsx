import { describe, expect, jest, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { Product } from '../../types/product.types';
import { ProductCard } from './product-card';

const watch: Product = {
  id: 'sport-watch',
  name: 'Sport watch',
  description: 'Tracks every run',
  priceInCents: 18_990_000,
  currency: 'COP',
  stock: 3,
  imageUrl: '/images/sport-watch.svg',
};

describe('ProductCard', () => {
  test('shows the product and sends its id when the customer pays', async () => {
    const onPay = jest.fn();
    render(<ProductCard product={watch} onPay={onPay} />);

    expect(
      screen.getByRole('heading', { name: 'Sport watch' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Tracks every run')).toBeInTheDocument();
    expect(screen.getByText(/^COP\s189,900$/)).toBeInTheDocument();
    expect(screen.getByText('3 in stock')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      '/images/sport-watch.svg',
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Pay with credit card' }),
    );

    expect(onPay).toHaveBeenCalledWith('sport-watch');
  });

  test('blocks the payment when there is no stock', async () => {
    const onPay = jest.fn();
    render(<ProductCard product={{ ...watch, stock: 0 }} onPay={onPay} />);

    const button = screen.getByRole('button', { name: 'Pay with credit card' });
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(button).toBeDisabled();

    await userEvent.click(button);

    expect(onPay).not.toHaveBeenCalled();
  });
});
