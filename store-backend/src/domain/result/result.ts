import type { Result } from './result.types.js';

export const ok = <T, E = never>(value: T): Result<T, E> => ({
  ok: true,
  value,
});

export const err = <E, T = never>(error: E): Result<T, E> => ({
  ok: false,
  error,
});

export const map = <T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U,
): Result<U, E> => (result.ok ? ok(fn(result.value)) : err(result.error));

export const andThen = async <T, U, E, F>(
  result: Result<T, E> | Promise<Result<T, E>>,
  next: (value: T) => Result<U, F> | Promise<Result<U, F>>,
): Promise<Result<U, E | F>> => {
  const resolved = await result;
  if (!resolved.ok) return err(resolved.error);
  return next(resolved.value);
};
