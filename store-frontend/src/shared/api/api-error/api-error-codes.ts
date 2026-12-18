// Codes the client raises itself. Codes sent by the backend arrive as text.
export const API_ERROR = {
  NETWORK: 'NETWORK_ERROR',
  TIMEOUT: 'REQUEST_TIMEOUT',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  UNKNOWN: 'UNKNOWN_ERROR',
} as const;
