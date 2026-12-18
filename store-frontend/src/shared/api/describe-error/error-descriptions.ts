import type { ErrorDescription } from './error-description.types';

const TRY_AGAIN = 'Something went wrong on our side. Please try again.';

// One sentence for each code a call can fail with. The codes the client
// raises itself are in api-error-codes; the rest come from the backend.
export const ERROR_DESCRIPTIONS = {
  NETWORK_ERROR: {
    message: 'We could not reach the server. Check your connection.',
    retryable: true,
  },
  REQUEST_TIMEOUT: {
    message: 'The server took too long to answer.',
    retryable: true,
  },
  INVALID_RESPONSE: {
    message: 'The server sent an answer we could not read.',
    retryable: true,
  },
  SERVICE_BUSY: {
    message: 'The service is busy right now. Try again in a moment.',
    retryable: true,
  },
  RATE_LIMITED: {
    message: 'Too many attempts. Wait a moment before trying again.',
    retryable: true,
  },
  VALIDATION_FAILED: {
    message: 'Some of the data was not accepted. Check the form.',
    retryable: true,
  },
  INTERNAL_ERROR: { message: TRY_AGAIN, retryable: true },
  UNKNOWN_ERROR: { message: TRY_AGAIN, retryable: true },
  OUT_OF_STOCK: {
    message: 'This product just ran out of stock.',
    retryable: false,
  },
  PRODUCT_NOT_FOUND: {
    message: 'This product is no longer available.',
    retryable: false,
  },
  GATEWAY_NOT_ALLOWED: {
    message:
      'The payment service is not the one this site is set up for. Your card was not used.',
    retryable: false,
  },
  GATEWAY_REJECTED: {
    message:
      'The payment service did not accept the card. Check the card data or use another card.',
    retryable: true,
  },
  CUSTOMER_NOT_FOUND: {
    message: 'We could not find the contact details of this order.',
    retryable: false,
  },
  DELIVERY_NOT_FOUND: {
    message: 'We could not find the delivery details of this order.',
    retryable: false,
  },
  ROUTE_NOT_FOUND: {
    message: 'The server does not know this request. Reload the page.',
    retryable: false,
  },
  TRANSACTION_NOT_FOUND: {
    message: 'We could not find this order.',
    retryable: false,
  },
  IDEMPOTENCY_CONFLICT: {
    message: 'This order changed after it was created. Start a new one.',
    retryable: false,
  },
} as const satisfies Record<string, ErrorDescription>;

// A code nobody planned for gets the general sentence, so a raw code never
// reaches the screen.
export const FALLBACK_DESCRIPTION: ErrorDescription = {
  message: TRY_AGAIN,
  retryable: true,
};
