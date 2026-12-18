import type { CheckoutFormValues } from '../../types/checkout-form.types';

// The text limits are the ones the backend enforces, so what passes in the
// form is not refused there.
export const CHECKOUT_FORM_LIMIT = {
  CARD_DIGITS: { min: 13, max: 19 },
  CVC_DIGITS: { min: 3, max: 4 },
  CARD_HOLDER: { min: 5, max: 50 },
  FULL_NAME: 100,
  ADDRESS: 200,
  CITY: 80,
  REGION: 80,
  EMAIL: 254,
  INSTALLMENTS: { min: 1, max: 36 },
} as const;

// The ones offered in the list, all inside the limit above.
export const INSTALLMENT_OPTIONS = [1, 3, 6, 12, 24, 36] as const;

export const EMPTY_CHECKOUT_FORM: CheckoutFormValues = {
  cardNumber: '',
  expiry: '',
  cvc: '',
  cardHolder: '',
  installments: 1,
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  region: '',
};
