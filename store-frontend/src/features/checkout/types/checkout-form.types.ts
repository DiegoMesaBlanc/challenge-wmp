// What the customer typed, as text, except the installments, which are picked
// from a list. The card fields live only in the form and are never stored.
export interface CheckoutFormValues {
  readonly cardNumber: string;
  // MM/YY
  readonly expiry: string;
  readonly cvc: string;
  readonly cardHolder: string;
  readonly installments: number;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly city: string;
  readonly region: string;
}

export type CheckoutFormErrors = Partial<
  Record<keyof CheckoutFormValues, string>
>;
