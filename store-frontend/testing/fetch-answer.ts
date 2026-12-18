import type { FetchLike } from '../src/shared/api/http-client/http-client.types';

// What a fetch call resolves to, with the status and body a test chooses.
export const fetchAnswer = (
  status: number,
  body: unknown,
): Awaited<ReturnType<FetchLike>> => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});
