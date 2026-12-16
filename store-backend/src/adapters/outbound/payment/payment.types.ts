import type { GATEWAY_OPERATION } from './gateway-operations.js';

export interface PaymentGatewaySettings {
  // Base URL without a trailing slash.
  readonly apiUrl: string;
  readonly privateKey: string;
  readonly integritySecret: string;
  readonly reportFailure: (failure: GatewayFailure) => void;
}

// What may be logged: no message, URL, body or key.
export interface GatewayFailure {
  readonly operation: (typeof GATEWAY_OPERATION)[keyof typeof GATEWAY_OPERATION];
  readonly name: string;
  readonly httpStatusCode?: number;
}

export interface GatewayReply {
  readonly status: number;
  // Undefined when the body is not JSON.
  readonly body: unknown;
}
