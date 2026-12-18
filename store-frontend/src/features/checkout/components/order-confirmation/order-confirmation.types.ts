import type { CheckoutFormValues } from '../../types/checkout-form.types';

export interface OrderConfirmationProps {
  // What the customer typed and the form already accepted.
  readonly values: CheckoutFormValues;
  readonly payLabel: string;
  // True while a payment runs or is being checked: nothing can be changed or sent.
  readonly disabled: boolean;
  readonly onEdit: () => void;
  readonly onPay: () => void;
}
