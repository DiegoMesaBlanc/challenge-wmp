import { describe, expect, jest, test } from '@jest/globals';

import { andThen, err, map, ok } from './result.js';
import type { Result } from './result.types.js';

const double = (value: number) => value * 2;

describe('Result', () => {
  test('wraps a value or an error', () => {
    expect(ok(42)).toEqual({ ok: true, value: 42 });
    expect(err('failed')).toEqual({ ok: false, error: 'failed' });
  });

  test('maps a success', () => {
    expect(map(ok(2), double)).toEqual(ok(4));
  });

  test('does not map a failure', () => {
    const next = jest.fn(double);

    expect(map(err<string, number>('failed'), next)).toEqual(err('failed'));
    expect(next).not.toHaveBeenCalled();
  });

  test('chains a success, from a value or a promise', async () => {
    const next = (value: number) => ok(value + 1);

    await expect(andThen(ok(5), next)).resolves.toEqual(ok(6));
    await expect(andThen(Promise.resolve(ok(10)), next)).resolves.toEqual(
      ok(11),
    );
  });

  test('stops the chain at the first failure', async () => {
    const next = jest.fn((value: number): Result<number, string> => ok(value));

    await expect(andThen(err<string, number>('failed'), next)).resolves.toEqual(
      err('failed'),
    );
    expect(next).not.toHaveBeenCalled();
  });

  test('returns the failure of the next step', async () => {
    await expect(andThen(ok(1), () => err('next failed'))).resolves.toEqual(
      err('next failed'),
    );
  });
});
