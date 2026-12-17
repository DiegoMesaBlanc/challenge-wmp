import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { App } from './app';

describe('App', () => {
  test('renders the store shell', () => {
    render(<App />);

    expect(screen.getByRole('main')).toHaveTextContent('Store');
    expect(screen.getByRole('main')).toHaveClass('shell');
  });
});
