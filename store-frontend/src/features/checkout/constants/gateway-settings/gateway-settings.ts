export const GATEWAY_SETTINGS = {
  TIMEOUT_MS: 20_000,
  // The gateway words its errors differently from our backend, so every
  // refusal is reported under this one code.
  REJECTED_CODE: 'GATEWAY_REJECTED',
  // The backend named a gateway this build is not set up to send cards to.
  NOT_ALLOWED_CODE: 'GATEWAY_NOT_ALLOWED',
} as const;
