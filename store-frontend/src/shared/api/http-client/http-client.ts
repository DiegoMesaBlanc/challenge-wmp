import { ApiError } from '../api-error/api-error';
import { API_ERROR } from '../api-error/api-error-codes';
import { buildPath } from '../build-path/build-path';
import type {
  FetchLike,
  HttpClient,
  HttpClientOptions,
} from './http-client.types';

const browserFetch: FetchLike = (url, init) => fetch(url, init);

// The backend answers { error: { code } }.
const readBackendErrorCode = (body: unknown): string | undefined => {
  if (typeof body !== 'object' || body === null) return undefined;
  const error = (body as { error?: unknown }).error;
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
};

const readJson = async (response: {
  json(): Promise<unknown>;
}): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

export const createHttpClient = ({
  baseUrl,
  timeoutMs,
  headers = {},
  fetchFn = browserFetch,
  readErrorCode = readBackendErrorCode,
}: HttpClientOptions): HttpClient => {
  const send = async (
    method: 'GET' | 'POST',
    segments: readonly string[],
    body?: unknown,
  ): Promise<unknown> => {
    const controller = new AbortController();
    // One timer covers the wait for the answer and the reading of its body.
    // The race ends the call even when fetch itself ignores the abort signal.
    const timeout = new Promise<never>((_resolve, reject) => {
      controller.signal.addEventListener(
        'abort',
        () => reject(new ApiError(API_ERROR.TIMEOUT)),
        { once: true },
      );
    });
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await Promise.race([
        fetchFn(`${baseUrl}${buildPath(segments)}`, {
          method,
          headers:
            body === undefined
              ? headers
              : { 'Content-Type': 'application/json', ...headers },
          body: body === undefined ? undefined : JSON.stringify(body),
          credentials: 'omit',
          redirect: 'error',
          signal: controller.signal,
        }),
        timeout,
      ]);
      const parsed = await Promise.race([readJson(response), timeout]);

      if (!response.ok) {
        throw new ApiError(
          readErrorCode(parsed) ?? API_ERROR.UNKNOWN,
          response.status,
        );
      }
      return parsed;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        controller.signal.aborted ? API_ERROR.TIMEOUT : API_ERROR.NETWORK,
      );
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    get: (segments) => send('GET', segments),
    post: (segments, body) => send('POST', segments, body),
  };
};
