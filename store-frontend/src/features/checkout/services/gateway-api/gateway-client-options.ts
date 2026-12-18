import { readApiBaseUrl } from '../../../../shared/api/api-base-url/api-base-url';
import type { HttpClientOptions } from '../../../../shared/api/http-client/http-client.types';
import { GATEWAY_SETTINGS } from '../../constants/gateway-settings/gateway-settings';
import type { CheckoutConfig } from '../../types/checkout-config.types';

// How to talk to the gateway the backend names. Only the options are made
// here; the composition root builds the client from them.
export const readGatewayClientOptions = ({
  paymentApiUrl,
  publicKey,
}: Pick<CheckoutConfig, 'paymentApiUrl' | 'publicKey'>): HttpClientOptions => ({
  baseUrl: readApiBaseUrl(paymentApiUrl, 'paymentApiUrl'),
  timeoutMs: GATEWAY_SETTINGS.TIMEOUT_MS,
  headers: { Authorization: `Bearer ${publicKey}` },
  readErrorCode: () => GATEWAY_SETTINGS.REJECTED_CODE,
});
