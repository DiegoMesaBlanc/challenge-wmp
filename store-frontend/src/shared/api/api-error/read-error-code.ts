import { ApiError } from './api-error';
import { API_ERROR } from './api-error-codes';

// What a failed call leaves in the state: a code the screen can name.
export const readErrorCode = (error: unknown): string =>
  error instanceof ApiError ? error.code : API_ERROR.UNKNOWN;
