import { describe, expect, test } from '@jest/globals';

import type { CheckoutFormValues } from '../../types/checkout-form.types';
import { validateCheckoutForm } from './validate-checkout-form';

const now = new Date(2026, 5, 15);

const valid: CheckoutFormValues = {
  cardNumber: '4242 4242 4242 4242',
  expiry: '08/30',
  cvc: '123',
  cardHolder: 'Ana Perez',
  installments: 1,
  fullName: 'Ana Perez',
  email: 'ana@example.com',
  phone: '+573001234567',
  address: 'Calle 1 # 2-3',
  city: 'Cali',
  region: 'Valle',
};

const check = (changes: Partial<CheckoutFormValues>) =>
  validateCheckoutForm({ ...valid, ...changes }, now);

describe('validateCheckoutForm', () => {
  test('finds nothing wrong with a complete form', () => {
    expect(check({})).toEqual({});
  });

  test('accepts the Mastercard test number and dashes between digits', () => {
    expect(check({ cardNumber: '5555-5555-5555-4444' })).toEqual({});
  });

  test.each([
    ['letters', '4242 4242 4242 42ab'],
    ['a number that fails the check digit', '4242 4242 4242 4241'],
    ['too few digits', '4242'],
    ['too many digits', '4242 4242 4242 4242 4242'],
    ['nothing', ''],
  ])('rejects a card number with %s', (_, cardNumber) => {
    expect(check({ cardNumber }).cardNumber).toBe('Enter a valid card number');
  });

  test.each([
    ['06/26', undefined],
    ['05/26', 'The card has expired'],
    ['12/25', 'The card has expired'],
    ['13/30', 'Use the format MM/YY'],
    ['00/30', 'Use the format MM/YY'],
    ['8/30', 'Use the format MM/YY'],
    ['', 'Use the format MM/YY'],
  ])('checks the expiry %p', (expiry, message) => {
    expect(check({ expiry }).expiry).toBe(message);
  });

  test.each([
    ['12', true],
    ['12a', true],
    ['12345', true],
    ['', true],
    ['123', false],
    ['1234', false],
  ])('checks the security code %p', (cvc, rejected) => {
    expect(check({ cvc }).cvc !== undefined).toBe(rejected);
  });

  test('checks the name on the card by its length, ignoring outer spaces', () => {
    expect(check({ cardHolder: '  Ana  ' }).cardHolder).toBeDefined();
    expect(check({ cardHolder: 'A'.repeat(51) }).cardHolder).toBeDefined();
    expect(check({ cardHolder: ' Ana P ' }).cardHolder).toBeUndefined();
  });

  test.each([0, 37, 1.5, Number.NaN])('rejects %p installments', (value) => {
    expect(check({ installments: value }).installments).toBeDefined();
  });

  test.each([1, 12, 36])('accepts %p installments', (value) => {
    expect(check({ installments: value }).installments).toBeUndefined();
  });

  test.each([
    'a@b.c',
    'ñandú@example.com',
    'a@b..com',
    'ana@@example.com',
    ` ${'a'.repeat(10)}@example.com`,
    `${'a'.repeat(250)}@example.com`,
  ])('rejects the email %p the backend would refuse', (email) => {
    expect(check({ email }).email).toBe('Enter a valid email');
  });

  test.each(['ana.perez+shop@example.co', "o'neil@mail.example.com"])(
    'accepts the email %p',
    (email) => {
      expect(check({ email }).email).toBeUndefined();
    },
  );

  test.each([
    ['email', 'ana@', 'Enter a valid email'],
    ['email', 'ana example@x.co', 'Enter a valid email'],
    ['phone', '123', 'Enter 7 to 15 digits, with an optional + at the start'],
    [
      'phone',
      '+57 300 123',
      'Enter 7 to 15 digits, with an optional + at the start',
    ],
  ] as const)('rejects the %s %p', (field, value, message) => {
    expect(check({ [field]: value })[field]).toBe(message);
  });

  test.each([
    ['fullName', 100],
    ['address', 200],
    ['city', 80],
    ['region', 80],
  ] as const)('requires %s and limits it to %i characters', (field, max) => {
    expect(check({ [field]: '   ' })[field]).toMatch(/is required$/);
    expect(check({ [field]: 'a'.repeat(max) })[field]).toBeUndefined();
    expect(check({ [field]: 'a'.repeat(max + 1) })[field]).toMatch(
      new RegExp(`at most ${max} characters$`),
    );
  });

  test('reports every field that has a problem at once', () => {
    const errors = validateCheckoutForm(
      { ...valid, cardNumber: '1', city: '', email: 'x' },
      now,
    );

    expect(Object.keys(errors).sort()).toEqual(['cardNumber', 'city', 'email']);
  });
});
