import { z } from 'zod';

import { ConfigError } from './config-error.js';
import type { AppConfig, Environment } from './config.types.js';
import { CURRENCY } from '../../domain/entities/currency-codes.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);
// Keys, URLs and tokens: no spaces, line breaks or invisible characters.
export const PRINTABLE_ASCII = /^[\x21-\x7e]+$/;
// Checked as written, because paths are appended to the text and not to the
// parsed URL, which forgives extra slashes and an empty query.
const API_URL = /^https:\/\/[^/?#@\\]+(\/[^?#\\]*)?$/;

// A URL with userinfo names a different host from the one a reader sees.
const parseUrl = (value: string): URL | undefined => {
  if (!URL.canParse(value)) return undefined;

  const url = new URL(value);
  return url.username || url.password || !url.hostname ? undefined : url;
};

const isApiUrl = (value: string): boolean =>
  PRINTABLE_ASCII.test(value) &&
  API_URL.test(value) &&
  parseUrl(value) !== undefined;

const isOrigin = (value: string): boolean => {
  const url = parseUrl(value);
  if (!url || url.origin !== value) return false;
  return url.protocol === 'https:' || LOCAL_HOSTS.has(url.hostname);
};

const isLocalEndpoint = (value: string): boolean => {
  const url = parseUrl(value);
  return !!url && LOCAL_HOSTS.has(url.hostname);
};

const required = z.string().min(1);
const cents = z.string().regex(/^\d+$/).transform(Number).pipe(z.int());

const settings = z
  .object({
    AWS_REGION: required,
    PRODUCTS_TABLE: required,
    TRANSACTIONS_TABLE: required,
    CUSTOMERS_TABLE: required,
    DELIVERIES_TABLE: required,
    PAYMENT_PUBLIC_KEY: z.string().regex(PRINTABLE_ASCII),
    PAYMENT_API_URL: z
      .string()
      .refine(isApiUrl)
      .transform((url) => url.replace(/\/+$/, '')),
    ALLOWED_ORIGINS: z
      .string()
      .default('')
      .transform((list) =>
        list
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.string().refine(isOrigin))),
    BASE_FEE_IN_CENTS: cents,
    DELIVERY_FEE_IN_CENTS: cents,
    DYNAMODB_ENDPOINT: z.string().refine(isLocalEndpoint).optional(),
    PAYMENT_SECRETS_PATH: z
      .string()
      .regex(/^\/[\w./-]+\/$/)
      .optional(),
    AWS_LAMBDA_FUNCTION_NAME: z.string().optional(),
  })
  // Deployed functions read their secrets from the parameter store only.
  .refine(
    (env) => !env.AWS_LAMBDA_FUNCTION_NAME || !!env.PAYMENT_SECRETS_PATH,
    { path: ['PAYMENT_SECRETS_PATH'], when: () => true },
  );

export const loadConfig = (env: Environment): AppConfig => {
  const set = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== ''),
  );
  const parsed = settings.safeParse(set);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => String(issue.path[0]));
    throw new ConfigError([...new Set(names)]);
  }

  const data = parsed.data;
  return {
    region: data.AWS_REGION,
    dynamoEndpoint: data.DYNAMODB_ENDPOINT,
    tables: {
      products: data.PRODUCTS_TABLE,
      transactions: data.TRANSACTIONS_TABLE,
      customers: data.CUSTOMERS_TABLE,
      deliveries: data.DELIVERIES_TABLE,
    },
    checkout: {
      fees: {
        baseFeeInCents: data.BASE_FEE_IN_CENTS,
        deliveryFeeInCents: data.DELIVERY_FEE_IN_CENTS,
      },
      currency: CURRENCY.COP,
      paymentApiUrl: data.PAYMENT_API_URL,
      publicKey: data.PAYMENT_PUBLIC_KEY,
    },
    allowedOrigins: data.ALLOWED_ORIGINS,
    secretsPath: data.PAYMENT_SECRETS_PATH,
  };
};
