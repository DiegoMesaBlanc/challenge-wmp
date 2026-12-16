import type { StatusReason } from '../entities/status-reason.js';
import type { TransactionStatus } from '../entities/transaction-status.js';
import type { Transaction } from '../entities/transaction.js';
import type { Customer } from '../entities/customer.js';
import type { Delivery } from '../entities/delivery.js';
import type { Result } from '../result/result.types.js';
import type { DomainError } from '../errors/domain-error.js';

export interface CreatePendingInput {
  readonly transaction: Transaction;
  readonly customer: Customer;
}

export interface ReserveInput {
  readonly transactionId: string;
  readonly productId: string;
  readonly customerId: string;
  readonly gatewayReference: string;
  readonly reservedAt: string;
}

export interface ClaimInput {
  readonly transactionId: string;
  readonly submitClaimId: string;
  readonly submittedAt: string;
}

export interface AttachGatewayTransactionInput {
  readonly transactionId: string;
  readonly gatewayTransactionId: string;
  readonly updatedAt: string;
}

export interface ReleaseInput {
  readonly transaction: Transaction;
  readonly status: Extract<TransactionStatus, 'DECLINED' | 'VOIDED' | 'ERROR'>;
  readonly statusReason: StatusReason;
  readonly updatedAt: string;
  readonly expiresAt: number;
  readonly onlyIfUnclaimed: boolean;
}

export interface ApproveInput {
  readonly transaction: Transaction;
  readonly delivery: Delivery;
  readonly updatedAt: string;
  readonly expiresAt: number;
}

// Every method is one atomic write. A condition that does not hold is returned
// as a value and leaves all records unchanged.
export interface CheckoutLedger {
  // Requires an unused transaction id.
  createPending(
    input: CreatePendingInput,
  ): Promise<Result<'CREATED' | 'ALREADY_EXISTS', DomainError>>;
  // Requires PENDING, reported before a missing unit. Takes one unit and removes
  // the expiry of the transaction and its customer.
  reserve(
    input: ReserveInput,
  ): Promise<Result<'RESERVED' | 'NOT_PENDING' | 'OUT_OF_STOCK', DomainError>>;
  // Requires PROCESSING and no earlier claim.
  claim(
    input: ClaimInput,
  ): Promise<Result<'CLAIMED' | 'NOT_CLAIMABLE', DomainError>>;
  // Requires PROCESSING.
  attachGatewayTransaction(
    input: AttachGatewayTransactionInput,
  ): Promise<Result<'SAVED' | 'NOT_PROCESSING', DomainError>>;
  // Requires PROCESSING, and no claim when onlyIfUnclaimed. Returns the unit and
  // sets the expiry of the transaction and its customer.
  release(
    input: ReleaseInput,
  ): Promise<Result<'RELEASED' | 'NOT_APPLIED', DomainError>>;
  // Requires PROCESSING. Stores the delivery and sets the expiry of the
  // transaction and its customer.
  approve(
    input: ApproveInput,
  ): Promise<Result<'APPROVED' | 'NOT_APPLIED', DomainError>>;
}
