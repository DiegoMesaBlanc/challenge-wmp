import type { Currency } from '../entities/currency.js';
import type { TransactionStatus } from '../entities/transaction-status.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface GatewayCharge {
  readonly id: string;
  readonly reference: string;
  readonly status: Exclude<TransactionStatus, 'PROCESSING'>;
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
  | { readonly kind: 'ACCEPTED'; readonly charge: GatewayCharge }
  | { readonly kind: 'REJECTED_CREDENTIALS' }
  | { readonly kind: 'REJECTED' }
  | { readonly kind: 'UNKNOWN' };

export interface PaymentGateway {
  createCharge(request: ChargeRequest): Promise<ChargeOutcome>;
  findChargeById(
    id: string,
  ): Promise<Result<GatewayCharge | undefined, DomainError>>;
  findChargeByReference(
    reference: string,
  ): Promise<Result<GatewayCharge | undefined, DomainError>>;
}
