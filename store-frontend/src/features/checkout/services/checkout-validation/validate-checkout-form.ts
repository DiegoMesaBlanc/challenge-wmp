import type {
  CheckoutFormErrors,
  CheckoutFormValues,
} from '../../types/checkout-form.types';
import { createCheckoutFormSchema } from './checkout-form.schema';

// Only the fields with a problem are reported, each with its first message.
export const validateCheckoutForm = (
  values: CheckoutFormValues,
  now: Date,
): CheckoutFormErrors => {
  const result = createCheckoutFormSchema(now).safeParse(values);
  if (result.success) return {};

  const messages = new Map<PropertyKey, string>();
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field !== undefined && !messages.has(field)) {
      messages.set(field, issue.message);
    }
  }
  return Object.fromEntries(messages);
};
