import type { DeliveryAddress } from '../../domain/entities/delivery-address.js';
import type { Fees } from '../../domain/entities/fees.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';
import type { CustomerRepository } from '../../domain/ports/customer-repository.js';
import type { IdGenerator } from '../../domain/ports/id-generator.js';
import type { ProductRepository } from '../../domain/ports/product-repository.js';
import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';

export interface CreateTransactionCommand {
  readonly transactionId: string;
  readonly productId: string;
  readonly customer: {
    readonly fullName: string;
    readonly email: string;
    readonly phone: string;
  };
  readonly delivery: DeliveryAddress;
}

export interface CreateTransactionDependencies {
  readonly products: ProductRepository;
  readonly customers: CustomerRepository;
  readonly transactions: TransactionRepository;
  readonly ledger: CheckoutLedger;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly fees: Fees;
}
