import { API_ERROR } from '../api-error/api-error-codes';
import { ApiError } from '../api-error/api-error';

// Everything that comes from the network is unknown until one of these reads
// it. A value of the wrong shape ends in one error, never in a crash later.
const invalid = () => new ApiError(API_ERROR.INVALID_RESPONSE);

export const readRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw invalid();
};

export const readList = (value: unknown): readonly unknown[] => {
  if (Array.isArray(value)) return value;
  throw invalid();
};

export const readString = (
  record: Record<string, unknown>,
  key: string,
): string => {
  const value = record[key];
  if (typeof value === 'string') return value;
  throw invalid();
};

export const readOptionalString = (
  record: Record<string, unknown>,
  key: string,
): string | undefined => {
  const value = record[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') return value;
  throw invalid();
};

export const readInteger = (
  record: Record<string, unknown>,
  key: string,
): number => {
  const value = record[key];
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  throw invalid();
};

export const readOneOf = <Value extends string>(
  record: Record<string, unknown>,
  key: string,
  allowed: readonly Value[],
): Value => {
  const value = readString(record, key);
  const found = allowed.find((candidate) => candidate === value);
  if (found !== undefined) return found;
  throw invalid();
};
