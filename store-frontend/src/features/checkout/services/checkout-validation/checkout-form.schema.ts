import { z } from 'zod';

import { CHECKOUT_FORM_LIMIT } from '../../constants/checkout-form/checkout-form';
import type { CheckoutFormValues } from '../../types/checkout-form.types';
import { isExpired, passesLuhn } from './card-checks';

const PHONE = /^\+?[0-9]{7,15}$/;
const CARD_DIGITS = /^\d+$/;
const MONTH_YEAR = /^(0[1-9]|1[0-2])\/\d{2}$/;

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must have at most ${max} characters`);

// The rules of the checkout form. The date is a parameter because whether a
// card has expired depends on today.
export const createCheckoutFormSchema = (
  now: Date,
): z.ZodType<CheckoutFormValues> => {
  const {
    CARD_DIGITS: card,
    CVC_DIGITS: cvc,
    CARD_HOLDER: holder,
  } = CHECKOUT_FORM_LIMIT;
  const { INSTALLMENTS: installments } = CHECKOUT_FORM_LIMIT;
  const installmentsMessage = `Choose from ${installments.min} to ${installments.max} installments`;

  return z.object({
    cardNumber: z.string().refine((typed) => {
      const digits = typed.replace(/[\s-]/g, '');
      return (
        CARD_DIGITS.test(digits) &&
        digits.length >= card.min &&
        digits.length <= card.max &&
        passesLuhn(digits)
      );
    }, 'Enter a valid card number'),
    expiry: z
      .string()
      .trim()
      .regex(MONTH_YEAR, 'Use the format MM/YY')
      .refine((typed) => !isExpired(typed, now), 'The card has expired'),
    cvc: z
      .string()
      .trim()
      .regex(
        new RegExp(`^\\d{${cvc.min},${cvc.max}}$`),
        'Enter the 3 or 4 digit code',
      ),
    cardHolder: z
      .string()
      .trim()
      .min(
        holder.min,
        `The name on the card must have ${holder.min} to ${holder.max} characters`,
      )
      .max(
        holder.max,
        `The name on the card must have ${holder.min} to ${holder.max} characters`,
      ),
    installments: z
      .number({ error: installmentsMessage })
      .int(installmentsMessage)
      .min(installments.min, installmentsMessage)
      .max(installments.max, installmentsMessage),
    fullName: requiredText('The full name', CHECKOUT_FORM_LIMIT.FULL_NAME),
    email: z
      .email('Enter a valid email')
      .max(CHECKOUT_FORM_LIMIT.EMAIL, 'Enter a valid email'),
    phone: z
      .string()
      .trim()
      .regex(PHONE, 'Enter 7 to 15 digits, with an optional + at the start'),
    address: requiredText('The address', CHECKOUT_FORM_LIMIT.ADDRESS),
    city: requiredText('The city', CHECKOUT_FORM_LIMIT.CITY),
    region: requiredText('The region', CHECKOUT_FORM_LIMIT.REGION),
  });
};
