import { readApiBaseUrl } from '../../../shared/api/api-base-url/api-base-url';
import { ConfigError } from '../../../shared/config/config-error/config-error';
import type { AppConfigResult, AppEnv } from './app-config.types';

const GATEWAY_ORIGINS_NAME = 'VITE_GATEWAY_ORIGINS';

// A list of addresses separated by commas; each one is checked like the API
// address and reduced to its origin, which is what is compared later.
const readGatewayOrigins = (value: string | undefined): readonly string[] => {
  const entries = (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  if (entries.length === 0) {
    throw new ConfigError(`${GATEWAY_ORIGINS_NAME} is not set`);
  }
  return entries.map(
    (entry) => new URL(readApiBaseUrl(entry, GATEWAY_ORIGINS_NAME)).origin,
  );
};

// Reads and checks the settings once, so a wrong one stops the build or the
// start of the app instead of failing in the middle of a purchase. The answer
// is a result, so the caller decides what a wrong setting means.
export const readAppConfig = (env: AppEnv): AppConfigResult => {
  try {
    return {
      ok: true,
      config: {
        apiUrl: readApiBaseUrl(env.VITE_API_URL),
        gatewayOrigins: readGatewayOrigins(env.VITE_GATEWAY_ORIGINS),
      },
    };
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    return { ok: false, problem: error.message };
  }
};
