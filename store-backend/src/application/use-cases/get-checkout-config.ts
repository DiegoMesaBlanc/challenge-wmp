import type { CheckoutConfig } from '../../domain/entities/checkout-config.js';
import type { DomainError } from '../../domain/errors/domain-error.js';
import { ok } from '../../domain/result/result.js';
import type { Result } from '../../domain/result/result.types.js';

export const getCheckoutConfig =
  (config: CheckoutConfig) => (): Result<CheckoutConfig, DomainError> =>
    ok(config);
