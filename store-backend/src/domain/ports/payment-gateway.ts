import type { Currency } from '../entities/currency.js';
import type { TransactionStatus } from '../entities/transaction-status.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';
import type { CHARGE_OUTCOME } from './charge-outcome-kinds.js';
import type { TRANSACTION_STATUS } from '../entities/transaction-status-values.js';

export interface GatewayCharge {
  readonly id: string;
  readonly reference: string;
  readonly status: Exclude<
    TransactionStatus,
    typeof TRANSACTION_STATUS.PROCESSING
  >;
  readonly amountInCents: number;
  readonly currency: string;
}

export interface ChargeRequest {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: Currency;
  readonly customerEmail: string;
  readonly cardToken: string;
  readonly acceptanceToken: string;
  readonly personalDataToken: string;
  readonly installments: number;
  readonly timeLimitMs: number;
}

export type ChargeOutcome =
  | {
      readonly kind: typeof CHARGE_OUTCOME.ACCEPTED;
      readonly charge: GatewayCharge;
    }
  | { readonly kind: typeof CHARGE_OUTCOME.REJECTED_CREDENTIALS }
  | { readonly kind: typeof CHARGE_OUTCOME.REJECTED }
  | { readonly kind: typeof CHARGE_OUTCOME.UNKNOWN };

export interface PaymentGateway {
  createCharge(request: ChargeRequest): Promise<ChargeOutcome>;
  findChargeById(
    id: string,
  ): Promise<Result<GatewayCharge | undefined, DomainError>>;
  findChargeByReference(
    reference: string,
  ): Promise<Result<GatewayCharge | undefined, DomainError>>;
}
