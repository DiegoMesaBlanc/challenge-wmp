import { describe, expect, jest, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { CheckoutFormValues } from '../../types/checkout-form.types';
import { OrderConfirmation } from './order-confirmation';

const values: CheckoutFormValues = {
  cardNumber: '4242 4242 4242 4242',
  expiry: '12/30',
  cvc: '987',
  cardHolder: 'Ana Perez',
  installments: 3,
  fullName: 'Ana Perez',
  email: 'ana@example.com',
  phone: '+573001234567',
  address: 'Calle 1 # 2-3',
  city: 'Cali',
  region: 'Valle',
};

const setup = (
  overrides: Partial<CheckoutFormValues> = {},
  disabled = false,
) => {
  const onEdit = jest.fn();
  const onPay = jest.fn();
  render(
    <OrderConfirmation
      values={{ ...values, ...overrides }}
      payLabel="Pay COP 1"
      disabled={disabled}
      onEdit={onEdit}
      onPay={onPay}
    />,
  );
  return { onEdit, onPay, user: userEvent.setup() };
};

describe('OrderConfirmation', () => {
  test('shows the brand and the last four digits, and never the number or the security code', () => {
    setup();

    expect(screen.getByText('Visa ending in 4242')).toBeInTheDocument();
    expect(screen.queryByText(/4242 4242/)).not.toBeInTheDocument();
    expect(screen.queryByText(/987/)).not.toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  test('names a Mastercard by its brand', () => {
    setup({ cardNumber: '5555 5555 5555 4444' });

    expect(screen.getByText('Mastercard ending in 4444')).toBeInTheDocument();
  });

  test('uses a plain label and no logo for a number with no known brand', () => {
    setup({ cardNumber: '9999 9999 9999 1111' });

    expect(screen.getByText('Card ending in 1111')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('calls Pay or Edit only when the customer chooses', async () => {
    const { onEdit, onPay, user } = setup();

    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onPay).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Pay COP 1' }));
    expect(onPay).toHaveBeenCalledTimes(1);
  });

  test('locks both buttons while a payment runs', () => {
    setup({}, true);

    expect(screen.getByRole('button', { name: 'Pay COP 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit details' })).toBeDisabled();
  });
});
