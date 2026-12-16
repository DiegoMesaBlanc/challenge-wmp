import type { GatewayReply } from './payment.types.js';

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

// One attempt, and the limit also covers reading the body. A redirect is an
// error, so the key is never sent anywhere else.
export const boundedRequest = async (
  url: string,
  init: RequestInit,
  timeLimitMs: number,
): Promise<GatewayReply> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeLimitMs);

  try {
    const response = await fetch(url, {
      ...init,
      redirect: 'error',
      signal: controller.signal,
    });
    return { status: response.status, body: parseJson(await response.text()) };
  } finally {
    clearTimeout(timeoutId);
  }
};
