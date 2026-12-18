import { describe, expect, test } from '@jest/globals';

import type { CheckoutFormValues } from '../../types/checkout-form.types';
import { toPaymentRequest, trimFormValues } from './to-payment-request';

const typed: CheckoutFormValues = {
  cardNumber: ' 4242 4242 4242 4242 ',
  expiry: ' 08/30',
  cvc: ' 987 ',
  cardHolder: ' Ana Perez ',
  installments: 3,
  fullName: ' Ana Perez ',
  email: ' ana@example.com ',
  phone: ' +573001234567',
  address: ' Calle 1 # 2-3 ',
  city: ' Cali ',
  region: ' Valle ',
};

describe('trimFormValues', () => {
  test('removes the outer spaces of every text and keeps the installments', () => {
    expect(trimFormValues(typed)).toEqual({
      cardNumber: '4242 4242 4242 4242',
      expiry: '08/30',
      cvc: '987',
      cardHolder: 'Ana Perez',
      installments: 3,
      fullName: 'Ana Perez',
      email: 'ana@example.com',
      phone: '+573001234567',
      address: 'Calle 1 # 2-3',
      city: 'Cali',
      region: 'Valle',
    });
  });
});

describe('toPaymentRequest', () => {
  test('builds the order and the card the way the payment takes them', () => {
    expect(toPaymentRequest(trimFormValues(typed), 'sport-watch')).toEqual({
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
      installments: 3,
    });
  });
});
