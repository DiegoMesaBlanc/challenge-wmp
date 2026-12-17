import { describe, expect, test } from '@jest/globals';
import { screen } from '@testing-library/react';

import { renderWithStore } from '../../testing/render-with-store';
import { App } from './app';

describe('App', () => {
  test('shows the store title and the products of the catalog', async () => {
    renderWithStore(<App />, {
      listProducts: async () => [
        {
          id: 'sport-watch',
          name: 'Sport watch',
          description: 'Tracks every run',
          priceInCents: 18_990_000,
          currency: 'COP',
          stock: 2,
          imageUrl: '/images/sport-watch.svg',
        },
      ],
    });

    expect(
      screen.getByRole('heading', { name: 'Store', level: 1 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Sport watch' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveClass('shell');
  });
});
