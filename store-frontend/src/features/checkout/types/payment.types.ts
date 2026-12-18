export interface PaymentInput {
  readonly cardToken: string;
  readonly acceptanceToken: string;
  readonly personalDataToken: string;
  readonly installments: number;
}
