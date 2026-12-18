// Typed by the customer, sent once to the gateway and never kept.
export interface CardInput {
  readonly number: string;
  readonly cvc: string;
  readonly expMonth: string;
  readonly expYear: string;
  readonly holder: string;
}
