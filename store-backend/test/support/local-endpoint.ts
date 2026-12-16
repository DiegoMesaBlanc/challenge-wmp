const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

// Tests create and delete tables, so they must never reach a real account.
export const localEndpoint = (value: string | undefined): string => {
  if (!value) throw new Error('DYNAMODB_ENDPOINT is not set');

  const url = new URL(value);
  if (
    url.protocol !== 'http:' ||
    url.username ||
    url.password ||
    !LOCAL_HOSTS.has(url.hostname)
  ) {
    throw new Error(`DYNAMODB_ENDPOINT is not a local address: ${url.host}`);
  }
  return url.origin;
};
