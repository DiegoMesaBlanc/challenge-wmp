import type { CardInput } from './card.types';
import type { OrderDraft } from './order.types';

// Everything the customer fills in before paying.
export interface PaymentRequest {
  readonly order: OrderDraft;
  readonly card: CardInput;
  readonly installments: number;
}
