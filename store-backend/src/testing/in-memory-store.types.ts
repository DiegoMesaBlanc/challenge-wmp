import type { Product } from '../domain/entities/product.js';
import type { Customer } from '../domain/entities/customer.js';
import type { Transaction } from '../domain/entities/transaction.js';
import type { Delivery } from '../domain/entities/delivery.js';
import type { CheckoutLedger } from '../domain/ports/checkout-ledger.js';
import type { ProductRepository } from '../domain/ports/product-repository.js';
import type { CustomerRepository } from '../domain/ports/customer-repository.js';
import type { TransactionRepository } from '../domain/ports/transaction-repository.js';
import type { DeliveryRepository } from '../domain/ports/delivery-repository.js';

export type StoreOperation =
  | 'findProduct'
  | 'listProducts'
  | 'findCustomer'
  | 'findTransaction'
  | 'findDelivery'
  | 'createPending'
  | 'reserve'
  | 'claim'
  | 'attachGatewayTransaction'
  | 'release'
  | 'approve';

export interface InMemoryStore {
  readonly products: ProductRepository;
  readonly customers: CustomerRepository;
  readonly transactions: TransactionRepository;
  readonly deliveries: DeliveryRepository;
  readonly ledger: CheckoutLedger;
  readonly data: {
    readonly products: Map<string, Product>;
    readonly customers: Map<string, Customer>;
    readonly transactions: Map<string, Transaction>;
    readonly deliveries: Map<string, Delivery>;
  };
  readonly calls: readonly StoreOperation[];
  // Fails the next call of the operation, after letting `after` calls pass.
  fail(
    operation: StoreOperation,
    options?: { readonly applyFirst?: boolean; readonly after?: number },
  ): void;
}

export interface StoreSeed {
  readonly products?: readonly Product[];
  readonly customers?: readonly Customer[];
  readonly transactions?: readonly Transaction[];
}

export interface PlannedFailure {
  readonly operation: StoreOperation;
  readonly applyFirst: boolean;
  readonly after: number;
}
