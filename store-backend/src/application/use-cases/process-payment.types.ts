import type { CardAuthorization } from '../services/submit-charge.types.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';
import type { CustomerRepository } from '../../domain/ports/customer-repository.js';
import type { IdGenerator } from '../../domain/ports/id-generator.js';
import type { PaymentGateway } from '../../domain/ports/payment-gateway.js';
import type { TransactionRepository } from '../../domain/ports/transaction-repository.js';
import type { ApplyCharge } from '../services/apply-charge.types.js';

export interface ProcessPaymentCommand extends CardAuthorization {
  readonly transactionId: string;
}

export interface ProcessPaymentDependencies {
  readonly transactions: TransactionRepository;
  readonly customers: CustomerRepository;
  readonly ledger: CheckoutLedger;
  readonly gateway: PaymentGateway;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly applyCharge: ApplyCharge;
}
