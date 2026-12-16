export interface PaymentGatewaySettings {
  // Base URL without a trailing slash.
  readonly apiUrl: string;
  readonly privateKey: string;
  readonly integritySecret: string;
  readonly reportFailure: (failure: GatewayFailure) => void;
}

// What may be logged: no message, URL, body or key.
export interface GatewayFailure {
  readonly operation: 'CREATE' | 'FIND';
  readonly name: string;
  readonly httpStatusCode?: number;
}

export interface GatewayReply {
  readonly status: number;
  // Undefined when the body is not JSON.
  readonly body: unknown;
}
