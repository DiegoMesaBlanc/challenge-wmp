import { ConfigError } from '../../config/config-error/config-error';

// The only addresses that may use plain http: the machine of the developer.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

const parse = (value: string): URL => {
  try {
    return new URL(value);
  } catch {
    throw new ConfigError('VITE_API_URL is not a valid address');
  }
};

// The address is parsed and not matched as text: the host is the one the URL
// parser reads, so an address with credentials in front of the host is refused.
export const readApiBaseUrl = (value: string | undefined): string => {
  if (!value) throw new ConfigError('VITE_API_URL is not set');

  const url = parse(value);
  const secure = url.protocol === 'https:';
  const local = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
  if (!secure && !local) {
    throw new ConfigError('VITE_API_URL must use https, or http on localhost');
  }
  if (url.username || url.password) {
    throw new ConfigError('VITE_API_URL must not carry credentials');
  }
  if (url.search || url.hash) {
    throw new ConfigError('VITE_API_URL must not carry a query or a fragment');
  }

  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
};
