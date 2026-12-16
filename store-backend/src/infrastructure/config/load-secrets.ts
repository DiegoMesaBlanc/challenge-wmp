import { GetParametersCommand, SSMClient } from '@aws-sdk/client-ssm';

import { ConfigError } from './config-error.js';
import { PRINTABLE_ASCII } from './load-config.js';
import type {
  Environment,
  PaymentSecrets,
  SsmClientOptions,
} from './config.types.js';

const DEADLINE_MS = 4000;
const PRIVATE_KEY = 'PAYMENT_PRIVATE_KEY';
const EVENTS_SECRET = 'PAYMENT_EVENTS_SECRET';
const INTEGRITY_SECRET = 'PAYMENT_INTEGRITY_SECRET';
const NAMES = [PRIVATE_KEY, EVENTS_SECRET, INTEGRITY_SECRET];

export const createSsmClient = (options: SsmClientOptions): SSMClient =>
  new SSMClient({
    region: options.region,
    endpoint: options.endpoint,
    credentials: options.credentials,
    maxAttempts: 2,
    requestHandler: options.requestHandler ?? {
      connectionTimeout: 1000,
      requestTimeout: 1500,
      throwOnRequestTimeout: true,
    },
  });

const readParameters = async (
  ssm: SSMClient,
  path: string,
): Promise<Environment> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEADLINE_MS);

  try {
    const { Parameters = [] } = await ssm.send(
      new GetParametersCommand({
        Names: NAMES.map((name) => `${path}${name}`),
        WithDecryption: true,
      }),
      { abortSignal: controller.signal },
    );
    return Object.fromEntries(
      Parameters.map(({ Name = '', Value }) => [
        Name.slice(path.length),
        Value,
      ]),
    );
  } catch (error) {
    // The error name alone: a message may repeat what was requested.
    const { name } = Object(error) as Partial<Error>;
    throw new ConfigError(['PAYMENT_SECRETS_PATH'], name);
  } finally {
    clearTimeout(timeoutId);
  }
};

// From the environment on a workstation, from the parameter store when deployed.
export const loadSecrets = async (
  secretsPath: string | undefined,
  env: Environment,
  ssm: SSMClient,
): Promise<PaymentSecrets> => {
  const values = secretsPath ? await readParameters(ssm, secretsPath) : env;
  const invalid = NAMES.filter(
    (name) => !PRINTABLE_ASCII.test(values[name] ?? ''),
  );
  if (invalid.length > 0) throw new ConfigError(invalid);

  return {
    privateKey: values[PRIVATE_KEY] as string,
    eventsSecret: values[EVENTS_SECRET] as string,
    integritySecret: values[INTEGRITY_SECRET] as string,
  };
};
