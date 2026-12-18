import type { ErrorDescription } from './error-description.types';
import { ERROR_DESCRIPTIONS, FALLBACK_DESCRIPTION } from './error-descriptions';

const descriptions = new Map<string, ErrorDescription>(
  Object.entries(ERROR_DESCRIPTIONS),
);

// Turns the code a failed call left in the state into words for the screen.
export const describeError = (code: string | undefined): ErrorDescription =>
  (code === undefined ? undefined : descriptions.get(code)) ??
  FALLBACK_DESCRIPTION;
