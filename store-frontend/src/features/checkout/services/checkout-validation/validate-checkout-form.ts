import type {
  CheckoutFormErrors,
  CheckoutFormValues,
} from '../../types/checkout-form.types';

// The text limits and the email rule are the ones the backend enforces (its
// zod schema), so what passes here is not refused there.
const LIMIT = {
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

const EXPIRY = /^(\d{2})\/(\d{2})$/;
// Same pattern as the email check of the backend validation library.
const EMAIL =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;
const PHONE = /^\+?[0-9]{7,15}$/;

// Catches a mistyped number before the gateway has to say so.
const passesLuhn = (digits: string): boolean => {
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

const isInRange = (value: number, range: { min: number; max: number }) =>
  value >= range.min && value <= range.max;

const isExpired = (expiry: string, now: Date): boolean | undefined => {
  const match = EXPIRY.exec(expiry);
  if (!match) return undefined;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return undefined;
  const year = 2000 + Number(match[2]);
  // The card works until the end of its last month.
  return (
    year < now.getFullYear() ||
    (year === now.getFullYear() && month < now.getMonth() + 1)
  );
};

const requiredText = (value: string, max: number, label: string) => {
  const text = value.trim();
  if (text.length === 0) return `${label} is required`;
  if (text.length > max) return `${label} must have at most ${max} characters`;
  return undefined;
};

export const validateCheckoutForm = (
  values: CheckoutFormValues,
  now: Date,
): CheckoutFormErrors => {
  const digits = values.cardNumber.replace(/[\s-]/g, '');
  const cvc = values.cvc.trim();
  const holder = values.cardHolder.trim();
  const expired = isExpired(values.expiry.trim(), now);

  const errors: CheckoutFormErrors = {
    cardNumber:
      !/^\d+$/.test(digits) ||
      !isInRange(digits.length, LIMIT.CARD_DIGITS) ||
      !passesLuhn(digits)
        ? 'Enter a valid card number'
        : undefined,
    expiry:
      expired === undefined
        ? 'Use the format MM/YY'
        : expired
          ? 'The card has expired'
          : undefined,
    cvc:
      !/^\d+$/.test(cvc) || !isInRange(cvc.length, LIMIT.CVC_DIGITS)
        ? 'Enter the 3 or 4 digit code'
        : undefined,
    cardHolder: !isInRange(holder.length, LIMIT.CARD_HOLDER)
      ? `The name on the card must have ${LIMIT.CARD_HOLDER.min} to ${LIMIT.CARD_HOLDER.max} characters`
      : undefined,
    installments:
      Number.isInteger(values.installments) &&
      isInRange(values.installments, LIMIT.INSTALLMENTS)
        ? undefined
        : `Choose from ${LIMIT.INSTALLMENTS.min} to ${LIMIT.INSTALLMENTS.max} installments`,
    fullName: requiredText(values.fullName, LIMIT.FULL_NAME, 'The full name'),
    email:
      values.email.length <= LIMIT.EMAIL && EMAIL.test(values.email)
        ? undefined
        : 'Enter a valid email',
    phone: PHONE.test(values.phone.trim())
      ? undefined
      : 'Enter 7 to 15 digits, with an optional + at the start',
    address: requiredText(values.address, LIMIT.ADDRESS, 'The address'),
    city: requiredText(values.city, LIMIT.CITY, 'The city'),
    region: requiredText(values.region, LIMIT.REGION, 'The region'),
  };

  // Only the fields with a problem are reported.
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message !== undefined),
  );
};
