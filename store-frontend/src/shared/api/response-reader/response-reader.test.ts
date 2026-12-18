import { describe, expect, test } from '@jest/globals';

import { ApiError } from '../api-error/api-error';
import {
  readInteger,
  readList,
  readOneOf,
  readOptionalString,
  readRecord,
  readString,
} from './response-reader';

const invalid = { code: 'INVALID_RESPONSE' };

describe('response-reader', () => {
  test('readRecord accepts an object and refuses null, a list and a scalar', () => {
    expect(readRecord({ a: 1 })).toEqual({ a: 1 });
    for (const value of [null, [], 'text', 3, undefined]) {
      expect(() => readRecord(value)).toThrow(ApiError);
      expect(() => readRecord(value)).toThrow(expect.objectContaining(invalid));
    }
  });

  test('readList accepts a list and refuses anything else', () => {
    expect(readList([1])).toEqual([1]);
    expect(() => readList({})).toThrow(ApiError);
  });

  test('readString and readInteger return the typed value or fail', () => {
    expect(readString({ a: 'x' }, 'a')).toBe('x');
    expect(readInteger({ a: 5 }, 'a')).toBe(5);
    expect(() => readString({ a: 1 }, 'a')).toThrow(ApiError);
    expect(() => readString({}, 'a')).toThrow(ApiError);
    expect(() => readInteger({ a: 1.5 }, 'a')).toThrow(ApiError);
    expect(() => readInteger({ a: '5' }, 'a')).toThrow(ApiError);
  });

  test('readOptionalString treats a missing value and null as absent', () => {
    expect(readOptionalString({}, 'a')).toBeUndefined();
    expect(readOptionalString({ a: null }, 'a')).toBeUndefined();
    expect(readOptionalString({ a: 'x' }, 'a')).toBe('x');
    expect(() => readOptionalString({ a: 2 }, 'a')).toThrow(ApiError);
  });

  test('readOneOf accepts only the listed values', () => {
    expect(readOneOf({ a: 'PENDING' }, 'a', ['PENDING', 'APPROVED'])).toBe(
      'PENDING',
    );
    expect(() => readOneOf({ a: 'OTHER' }, 'a', ['PENDING'])).toThrow(ApiError);
  });
});
