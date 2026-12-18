import type { CheckoutFormValues } from '../../types/checkout-form.types';
import type { PaymentRequest } from '../../types/payment-request.types';

// Outer spaces are not part of what the customer meant, and the backend
// would count them in the limits.
export const trimFormValues = (
  values: CheckoutFormValues,
): CheckoutFormValues => ({
  cardNumber: values.cardNumber.trim(),
  expiry: values.expiry.trim(),
  cvc: values.cvc.trim(),
  cardHolder: values.cardHolder.trim(),
  installments: values.installments,
  fullName: values.fullName.trim(),
  email: values.email.trim(),
  phone: values.phone.trim(),
  address: values.address.trim(),
  city: values.city.trim(),
  region: values.region.trim(),
});

// Turns a form that already passed the validation into what the payment takes:
// the digits alone for the card and the expiry as the gateway names it.
export const toPaymentRequest = (
  values: CheckoutFormValues,
  productId: string,
): PaymentRequest => {
  const [expMonth = '', expYear = ''] = values.expiry.split('/');
  return {
    order: {
      productId,
      customer: {
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
      },
      delivery: {
        address: values.address,
        city: values.city,
        region: values.region,
      },
    },
    card: {
      number: values.cardNumber.replace(/\D/g, ''),
      cvc: values.cvc,
      expMonth,
      expYear,
      holder: values.cardHolder,
    },
    installments: values.installments,
  };
};
