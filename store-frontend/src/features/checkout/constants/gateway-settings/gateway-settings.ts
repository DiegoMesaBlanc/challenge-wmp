export const GATEWAY_SETTINGS = {
  TIMEOUT_MS: 20_000,
  // The gateway words its errors differently from our backend, so every
  // refusal is reported under this one code.
  REJECTED_CODE: 'GATEWAY_REJECTED',
} as const;
