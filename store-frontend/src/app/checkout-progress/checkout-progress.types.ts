// What is kept in the browser so a refresh can pick the purchase up again:
// ids only, never the data of the customer or anything about the card.
export interface CheckoutProgress {
  readonly transactionId: string | undefined;
  readonly productId: string | undefined;
}
