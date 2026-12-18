import type { HTMLInputAutoCompleteAttribute } from 'react';

import type { CheckoutFormValues } from '../../types/checkout-form.types';

export interface CheckoutFormProps {
  // True while a payment runs or is being checked: nothing can be changed or sent.
  readonly disabled: boolean;
  readonly submitLabel: string;
  // What the fields start with: empty, or what was typed before coming back to edit.
  readonly initialValues?: CheckoutFormValues;
  // Receives the values already checked and without outer spaces.
  readonly onSubmit: (values: CheckoutFormValues) => void;
}

// The fields typed as plain text; the installments come from a list.
export type TextField = Exclude<keyof CheckoutFormValues, 'installments'>;

export interface TextFieldOptions {
  readonly type?: 'text' | 'email' | 'tel';
  readonly inputMode?: 'numeric' | 'email' | 'tel';
  readonly autoComplete?: HTMLInputAutoCompleteAttribute;
  readonly maxLength?: number;
  // Turns what was typed into what is kept (grouping, digits only).
  readonly clean?: (typed: string) => string;
}
