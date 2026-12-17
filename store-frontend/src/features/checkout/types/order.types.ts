export interface Customer {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
}

export interface Delivery {
  readonly address: string;
  readonly city: string;
  readonly region: string;
}

// What the customer chooses; the browser adds the transaction id when it sends it.
export interface OrderDraft {
  readonly productId: string;
  readonly customer: Customer;
  readonly delivery: Delivery;
}

export interface CreateOrderInput extends OrderDraft {
  readonly transactionId: string;
}
