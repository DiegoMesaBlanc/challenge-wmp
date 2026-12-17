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

export interface CreateOrderInput {
  readonly transactionId: string;
  readonly productId: string;
  readonly customer: Customer;
  readonly delivery: Delivery;
}
