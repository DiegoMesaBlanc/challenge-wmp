import { describe, expect, jest, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CheckoutForm } from './checkout-form';

const fill = async (
  user: ReturnType<typeof userEvent.setup>,
  overrides: Record<string, string> = {},
) => {
  const values: Record<string, string> = {
    'Card number': '4242424242424242',
    'Expiry (MM/YY)': '1299',
    'Security code': '987',
    'Name on the card': 'Ana Perez',
    'Full name': ' Ana Perez ',
    Email: 'ana@example.com',
    Phone: '+573001234567',
    Address: 'Calle 1 # 2-3',
    City: 'Cali',
    Region: 'Valle',
    ...overrides,
  };
  for (const [label, text] of Object.entries(values)) {
    await user.type(screen.getByLabelText(label), text);
  }
};

const setup = (disabled = false) => {
  const onSubmit = jest.fn();
  render(
    <CheckoutForm
      disabled={disabled}
      submitLabel="Pay COP 1"
      onSubmit={onSubmit}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
};

describe('CheckoutForm', () => {
  test('groups the card number and shows the brand while it is typed', async () => {
    const { user } = setup();
    const number = screen.getByLabelText('Card number');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    await user.type(number, '4242424242424242');
    expect(number).toHaveValue('4242 4242 4242 4242');
    expect(screen.getByRole('img', { name: 'Visa' })).toBeInTheDocument();

    await user.clear(number);
    await user.type(number, '5555555555554444');
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
  });

  test('puts the slash in the expiry and keeps only digits in the code', async () => {
    const { user } = setup();

    await user.type(screen.getByLabelText('Expiry (MM/YY)'), '1230');
    await user.type(screen.getByLabelText('Security code'), '9a8b7');

    expect(screen.getByLabelText('Expiry (MM/YY)')).toHaveValue('12/30');
    expect(screen.getByLabelText('Security code')).toHaveValue('987');
  });

  test('shows what is wrong in each field and sends nothing', async () => {
    const { onSubmit, user } = setup();

    await user.click(screen.getByRole('button', { name: 'Pay COP 1' }));

    expect(screen.getByText('Enter a valid card number')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('The address is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('sends the values without outer spaces once everything is right', async () => {
    const { onSubmit, user } = setup();
    await fill(user);
    await user.selectOptions(screen.getByLabelText('Installments'), '6');

    await user.click(screen.getByRole('button', { name: 'Pay COP 1' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      cardNumber: '4242 4242 4242 4242',
      expiry: '12/99',
      cvc: '987',
      cardHolder: 'Ana Perez',
      installments: 6,
      fullName: 'Ana Perez',
      email: 'ana@example.com',
      phone: '+573001234567',
      address: 'Calle 1 # 2-3',
      city: 'Cali',
      region: 'Valle',
    });
  });

  test('clears an error once the field is sent right', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Pay COP 1' }));
    expect(screen.getByText('The city is required')).toBeInTheDocument();

    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Pay COP 1' }));

    expect(screen.queryByText('The city is required')).not.toBeInTheDocument();
  });

  test('blocks every field and the button while disabled', () => {
    setup(true);

    expect(screen.getByLabelText('Card number')).toBeDisabled();
    expect(screen.getByLabelText('Address')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pay COP 1' })).toBeDisabled();
  });
});
