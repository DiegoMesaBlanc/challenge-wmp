import { HttpStatus } from '@nestjs/common';

import { DOMAIN_ERROR } from '../../../domain/errors/domain-error-codes.js';
import type { DomainErrorCode } from '../../../domain/errors/domain-error.js';

// A record, so a new domain code does not compile without a status.
export const ERROR_STATUSES: Readonly<Record<DomainErrorCode, HttpStatus>> = {
  [DOMAIN_ERROR.PRODUCT_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [DOMAIN_ERROR.TRANSACTION_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [DOMAIN_ERROR.CUSTOMER_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [DOMAIN_ERROR.DELIVERY_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [DOMAIN_ERROR.OUT_OF_STOCK]: HttpStatus.CONFLICT,
  [DOMAIN_ERROR.IDEMPOTENCY_CONFLICT]: HttpStatus.CONFLICT,
  [DOMAIN_ERROR.INVALID_EVENT_SIGNATURE]: HttpStatus.UNAUTHORIZED,
  [DOMAIN_ERROR.SERVICE_BUSY]: HttpStatus.SERVICE_UNAVAILABLE,
};
