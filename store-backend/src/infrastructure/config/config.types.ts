import type { SSMClientConfig } from '@aws-sdk/client-ssm';

import type { TableNames } from '../../adapters/outbound/persistence/persistence.types.js';
import type { CheckoutConfig } from '../../domain/entities/checkout-config.js';

export type Environment = Readonly<Record<string, string | undefined>>;

export interface AppConfig {
  readonly region: string;
  readonly dynamoEndpoint?: string;
  readonly tables: TableNames;
  readonly checkout: CheckoutConfig;
  readonly allowedOrigins: readonly string[];
  readonly secretsPath?: string;
}

export interface PaymentSecrets {
  readonly privateKey: string;
  readonly integritySecret: string;
}

export interface SsmClientOptions {
  readonly region: string;
  readonly endpoint?: string;
  readonly credentials?: {
    readonly accessKeyId: string;
    readonly secretAccessKey: string;
  };
  readonly requestHandler?: SSMClientConfig['requestHandler'];
}
