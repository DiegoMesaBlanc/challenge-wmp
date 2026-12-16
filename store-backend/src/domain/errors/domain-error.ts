export type DomainErrorCode =
  | 'PRODUCT_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND'
  | 'CUSTOMER_NOT_FOUND'
  | 'DELIVERY_NOT_FOUND'
  | 'OUT_OF_STOCK'
  | 'IDEMPOTENCY_CONFLICT'
  | 'INVALID_EVENT_SIGNATURE'
  | 'SERVICE_BUSY';

export interface DomainError {
  readonly code: DomainErrorCode;
}
