import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';

import { ApiError } from '../api-error/api-error';
import { createHttpClient } from './http-client';
import type { FetchLike, FetchResponse } from './http-client.types';

const answer = (status: number, body: unknown): FetchResponse => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

const BASE = 'https://api.example.com';

describe('createHttpClient', () => {
  test('sends a get request to the encoded path and returns the body', async () => {
    const fetchFn = jest.fn<FetchLike>(async () => answer(200, [{ id: 'a' }]));
    const client = createHttpClient({
      baseUrl: BASE,
      timeoutMs: 1000,
      fetchFn,
    });

    await expect(client.get(['products', 'a/b'])).resolves.toEqual([
      { id: 'a' },
    ]);

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://api.example.com/products/a%2Fb');
    expect(init).toMatchObject({
      method: 'GET',
      credentials: 'omit',
      redirect: 'error',
    });
    expect(init.body).toBeUndefined();
  });

  test('sends a post request with a json body and the extra headers', async () => {
    const fetchFn = jest.fn<FetchLike>(async () => answer(201, { id: 't1' }));
    const client = createHttpClient({
      baseUrl: BASE,
      timeoutMs: 1000,
      headers: { Authorization: 'Bearer key' },
      fetchFn,
    });

    await client.post(['transactions'], { productId: 'p1' });

    const [, init] = fetchFn.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"productId":"p1"}');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer key',
    });
  });

  test('turns the code of a backend error into an ApiError with its status', async () => {
    const fetchFn: FetchLike = async () =>
      answer(409, { error: { code: 'OUT_OF_STOCK' } });
    const client = createHttpClient({
      baseUrl: BASE,
      timeoutMs: 1000,
      fetchFn,
    });

    await expect(client.get(['products'])).rejects.toMatchObject({
      code: 'OUT_OF_STOCK',
      status: 409,
    });
  });

  test.each([
    [
      'an answer that is not json',
      async () => ({
        ok: false,
        status: 500,
        json: async () => {
          throw new SyntaxError('x');
        },
      }),
    ],
    ['an error body with no code', async () => answer(500, { error: {} })],
    [
      'an error body that is not an object',
      async () => answer(502, 'bad gateway'),
    ],
    ['an error body that is null', async () => answer(500, null)],
    [
      'an error whose code is not text',
      async () => answer(500, { error: { code: 7 } }),
    ],
  ])('uses the unknown code for %s', async (_, respond) => {
    const client = createHttpClient({
      baseUrl: BASE,
      timeoutMs: 1000,
      fetchFn: respond,
    });

    await expect(client.get(['x'])).rejects.toMatchObject({
      code: 'UNKNOWN_ERROR',
    });
  });

  test('reads the error code with the reader the caller supplies', async () => {
    const fetchFn: FetchLike = async () =>
      answer(422, { error: { type: 'INPUT_VALIDATION_ERROR' } });
    const client = createHttpClient({
      baseUrl: BASE,
      timeoutMs: 1000,
      fetchFn,
      readErrorCode: () => 'GATEWAY_REJECTED',
    });

    await expect(client.post(['tokens'], {})).rejects.toMatchObject({
      code: 'GATEWAY_REJECTED',
      status: 422,
    });
  });

  test('reports a network failure as NETWORK_ERROR', async () => {
    const fetchFn: FetchLike = async () => {
      throw new TypeError('Failed to fetch');
    };
    const client = createHttpClient({
      baseUrl: BASE,
      timeoutMs: 1000,
      fetchFn,
    });

    await expect(client.get(['x'])).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  describe('when the server never answers', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('gives up with REQUEST_TIMEOUT once the time is spent', async () => {
      const fetchFn: FetchLike = (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        });
      const client = createHttpClient({
        baseUrl: BASE,
        timeoutMs: 5000,
        fetchFn,
      });

      const result = client.get(['x']).catch((error: unknown) => error);
      await jest.advanceTimersByTimeAsync(5000);

      const error = await result;
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ code: 'REQUEST_TIMEOUT' });
    });

    test('gives up even when fetch ignores the abort and never answers', async () => {
      const fetchFn: FetchLike = () => new Promise(() => undefined);
      const client = createHttpClient({
        baseUrl: BASE,
        timeoutMs: 5000,
        fetchFn,
      });

      const result = client.get(['x']).catch((error: unknown) => error);
      await jest.advanceTimersByTimeAsync(5000);

      await expect(result).resolves.toMatchObject({ code: 'REQUEST_TIMEOUT' });
    });

    test('also bounds the reading of an answer body that never ends', async () => {
      const fetchFn: FetchLike = async () => ({
        ok: true,
        status: 200,
        json: () => new Promise<unknown>(() => undefined),
      });
      const client = createHttpClient({
        baseUrl: BASE,
        timeoutMs: 5000,
        fetchFn,
      });

      const result = client.get(['x']).catch((error: unknown) => error);
      await jest.advanceTimersByTimeAsync(5000);

      await expect(result).resolves.toMatchObject({ code: 'REQUEST_TIMEOUT' });
    });
  });
});
