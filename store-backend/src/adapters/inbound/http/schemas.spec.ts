import { describe, expect, test } from '@jest/globals';

import {
  createTransactionSchema,
  idSchema,
  paymentSchema,
  productIdSchema,
} from './schemas.js';

const order = {
  transactionId: '6f1c1f7e-3c0d-4f0e-9d53-6a1f4a1d2b10',
  productId: 'mechanical-keyboard',
  customer: {
    fullName: ' Ana Pérez ',
    email: 'ana@example.com',
    phone: '+573001112233',
  },
  delivery: {
    address: 'Calle 1 # 2-3',
    city: 'Bogotá',
    region: 'Cundinamarca',
  },
};

const payment = {
  cardToken: 'tok_test_123',
  acceptanceToken: 'acc_test_123',
  personalDataToken: 'per_test_123',
  installments: 3,
};

describe('createTransactionSchema', () => {
  test('accepts an order and trims the free text', () => {
    const parsed = createTransactionSchema.safeParse(order);

    expect(parsed.success).toBe(true);
    expect(parsed.data?.customer.fullName).toBe('Ana Pérez');
  });

  test('refuses a field the browser must not send, such as an amount or a status', () => {
    expect(
      createTransactionSchema.safeParse({ ...order, amount: 1 }).success,
    ).toBe(false);
    expect(
      createTransactionSchema.safeParse({
        ...order,
        customer: { ...order.customer, status: 'APPROVED' },
      }).success,
    ).toBe(false);
  });

  test.each([
    ['an id that is not a UUID', { transactionId: 'abc' }],
    ['a product id with capitals', { productId: 'Keyboard' }],
    ['a blank name', { customer: { ...order.customer, fullName: '   ' } }],
    ['an invalid e-mail', { customer: { ...order.customer, email: 'ana' } }],
    ['a phone with letters', { customer: { ...order.customer, phone: '3a' } }],
    ['a missing delivery', { delivery: undefined }],
  ])('refuses %s', (_name, change) => {
    expect(
      createTransactionSchema.safeParse({ ...order, ...change }).success,
    ).toBe(false);
  });
});

describe('the limits of the input', () => {
  test('accept the largest values each field allows', () => {
    expect(
      createTransactionSchema.safeParse({
        ...order,
        productId: 'a'.repeat(64),
        customer: {
          fullName: 'n'.repeat(100),
          email: `${'e'.repeat(64)}@${'d'.repeat(60)}.${'d'.repeat(60)}.${'d'.repeat(60)}.com`,
          phone: '1'.repeat(15),
        },
        delivery: {
          address: 'a'.repeat(200),
          city: 'c'.repeat(80),
          region: 'r'.repeat(80),
        },
      }).success,
    ).toBe(true);
    expect(
      paymentSchema.safeParse({
        cardToken: 't'.repeat(500),
        acceptanceToken: 'a',
        personalDataToken: 'p',
        installments: 36,
      }).success,
    ).toBe(true);
    expect(
      paymentSchema.safeParse({ ...payment, installments: 1 }).success,
    ).toBe(true);
  });

  test.each([
    ['a name over 100 characters', { fullName: 'n'.repeat(101) }],
    ['a phone over 15 digits', { phone: '1'.repeat(16) }],
    ['a phone under 7 digits', { phone: '123456' }],
    [
      'an e-mail over 254 characters',
      {
        email: `${'e'.repeat(64)}@${'d'.repeat(63)}.${'d'.repeat(63)}.${'d'.repeat(63)}.com`,
      },
    ],
  ])('refuse %s', (_name, change) => {
    expect(
      createTransactionSchema.safeParse({
        ...order,
        customer: { ...order.customer, ...change },
      }).success,
    ).toBe(false);
  });
});

describe('paymentSchema', () => {
  test('accepts the three tokens and the installments', () => {
    expect(paymentSchema.safeParse(payment).success).toBe(true);
  });

  test.each([
    ['a token with a space', { cardToken: 'tok 1' }],
    ['a token that is too long', { cardToken: 'a'.repeat(501) }],
    ['an empty token', { personalDataToken: '' }],
    ['a missing token', { acceptanceToken: undefined }],
    ['installments sent as text', { installments: '3' }],
    ['zero installments', { installments: 0 }],
    ['more than 36 installments', { installments: 37 }],
    ['fractional installments', { installments: 1.5 }],
    ['a card number field', { cardNumber: '4242424242424242' }],
  ])('refuses %s', (_name, change) => {
    expect(paymentSchema.safeParse({ ...payment, ...change }).success).toBe(
      false,
    );
  });
});

describe('id schemas', () => {
  test('accept a UUID and a readable product slug', () => {
    expect(idSchema.safeParse(order.transactionId).success).toBe(true);
    expect(productIdSchema.safeParse('smart-watch-2').success).toBe(true);
  });

  test('refuse a slug with a slash, two dashes or more than 64 characters', () => {
    expect(productIdSchema.safeParse('a/b').success).toBe(false);
    expect(productIdSchema.safeParse('a--b').success).toBe(false);
    expect(productIdSchema.safeParse('a'.repeat(65)).success).toBe(false);
  });
});
