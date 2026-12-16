import type { Transaction } from '../../domain/entities/transaction.js';
import type { CheckoutLedger } from '../../domain/ports/checkout-ledger.js';
import type { Clock } from '../../domain/ports/clock.js';
import type {
  ChargeRequest,
  PaymentGateway,
} from '../../domain/ports/payment-gateway.js';
import type { ApplyCharge } from './apply-charge.types.js';

export interface SubmitChargeDependencies {
  readonly gateway: PaymentGateway;
  readonly ledger: CheckoutLedger;
  readonly clock: Clock;
  readonly applyCharge: ApplyCharge;
}

export type CardAuthorization = Pick<
  ChargeRequest,
  'cardToken' | 'acceptanceToken' | 'personalDataToken' | 'installments'
>;

export interface ChargeSubmission {
  readonly transaction: Transaction;
  readonly reference: string;
  readonly customerEmail: string;
  readonly card: CardAuthorization;
  readonly timeLimitMs: number;
}
