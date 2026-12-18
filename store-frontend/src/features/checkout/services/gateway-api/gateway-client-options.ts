import { ApiError } from '../../../../shared/api/api-error/api-error';
import { readApiBaseUrl } from '../../../../shared/api/api-base-url/api-base-url';
import type { HttpClientOptions } from '../../../../shared/api/http-client/http-client.types';
import { GATEWAY_SETTINGS } from '../../constants/gateway-settings/gateway-settings';
import type { CheckoutConfig } from '../../types/checkout-config.types';

// How to talk to the gateway the backend names. Only the options are made
// here; the composition root builds the client from them. The card goes to
// the address the backend sends, so that address must be one of the origins
// this build was set up for; any other is refused before the card is read.
export const readGatewayClientOptions = (
  {
    paymentApiUrl,
    publicKey,
  }: Pick<CheckoutConfig, 'paymentApiUrl' | 'publicKey'>,
  allowedOrigins: readonly string[],
): HttpClientOptions => {
  const baseUrl = readApiBaseUrl(paymentApiUrl, 'paymentApiUrl');
  if (!allowedOrigins.includes(new URL(baseUrl).origin)) {
    throw new ApiError(GATEWAY_SETTINGS.NOT_ALLOWED_CODE);
  }
  return {
    baseUrl,
    timeoutMs: GATEWAY_SETTINGS.TIMEOUT_MS,
    headers: { Authorization: `Bearer ${publicKey}` },
    readErrorCode: () => GATEWAY_SETTINGS.REJECTED_CODE,
  };
};
