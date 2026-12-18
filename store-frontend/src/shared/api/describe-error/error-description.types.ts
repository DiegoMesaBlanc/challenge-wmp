// What a failed call says to the customer: the sentence to show, and whether
// asking again can change the outcome.
export interface ErrorDescription {
  readonly message: string;
  readonly retryable: boolean;
}
