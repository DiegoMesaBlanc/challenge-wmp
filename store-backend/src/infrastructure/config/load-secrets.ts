import { GetParametersCommand, SSMClient } from '@aws-sdk/client-ssm';

import { AWS_ATTEMPT_LIMITS } from '../../adapters/outbound/aws-attempt-limits.js';
import { withDeadline } from '../../adapters/outbound/with-deadline.js';
import { TIME_BUDGET } from '../../domain/rules/time-budgets.js';
import { ConfigError } from './config-error.js';
import { PRINTABLE_ASCII } from './load-config.js';
import type {
  Environment,
  PaymentSecrets,
  SsmClientOptions,
} from './config.types.js';

const PRIVATE_KEY = 'PAYMENT_PRIVATE_KEY';
const INTEGRITY_SECRET = 'PAYMENT_INTEGRITY_SECRET';
const NAMES = [PRIVATE_KEY, INTEGRITY_SECRET];

export const createSsmClient = (options: SsmClientOptions): SSMClient =>
  new SSMClient({
    region: options.region,
    endpoint: options.endpoint,
    credentials: options.credentials,
    maxAttempts: AWS_ATTEMPT_LIMITS.maxAttempts,
    requestHandler: options.requestHandler ?? AWS_ATTEMPT_LIMITS.requestHandler,
  });

const readParameters = async (
  ssm: SSMClient,
  path: string,
): Promise<Environment> => {
  try {
    const { Parameters = [] } = await withDeadline(
      TIME_BUDGET.DEPENDENCY_CALL_MS,
      (signal) =>
        ssm.send(
          new GetParametersCommand({
            Names: NAMES.map((name) => `${path}${name}`),
            WithDecryption: true,
          }),
          { abortSignal: signal },
        ),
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
    integritySecret: values[INTEGRITY_SECRET] as string,
  };
};
