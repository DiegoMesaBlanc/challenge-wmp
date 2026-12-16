import { describe, expect, test } from '@jest/globals';

import { ConfigError } from './config-error.js';
import { loadConfig } from './load-config.js';

const environment = {
  AWS_REGION: 'us-east-2',
  PRODUCTS_TABLE: 'products',
  TRANSACTIONS_TABLE: 'transactions',
  CUSTOMERS_TABLE: 'customers',
  DELIVERIES_TABLE: 'deliveries',
  PAYMENT_API_URL: 'https://gateway.example.com/v1/',
  PAYMENT_PUBLIC_KEY: 'public-key',
  BASE_FEE_IN_CENTS: '300000',
  DELIVERY_FEE_IN_CENTS: '1000000',
};

const failure = (env: Record<string, string>): ConfigError => {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new ConfigError([], 'accepted');
};

describe('loadConfig', () => {
  test('reads the settings and leaves the optional ones empty', () => {
    expect(loadConfig({ ...environment, DYNAMODB_ENDPOINT: '' })).toEqual({
      region: 'us-east-2',
      tables: {
        products: 'products',
        transactions: 'transactions',
        customers: 'customers',
        deliveries: 'deliveries',
      },
      checkout: {
        fees: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 },
        currency: 'COP',
        paymentApiUrl: 'https://gateway.example.com/v1',
        publicKey: 'public-key',
      },
      allowedOrigins: [],
    });
  });

  test('reads the origins, the local database and the secrets path', () => {
    const config = loadConfig({
      ...environment,
      ALLOWED_ORIGINS: 'https://shop.example.com, http://localhost:5173,',
      DYNAMODB_ENDPOINT: 'http://127.0.0.1:8000',
      PAYMENT_SECRETS_PATH: '/store-test/payment/',
      AWS_LAMBDA_FUNCTION_NAME: 'store',
    });

    expect(config).toMatchObject({
      allowedOrigins: ['https://shop.example.com', 'http://localhost:5173'],
      dynamoEndpoint: 'http://127.0.0.1:8000',
      secretsPath: '/store-test/payment/',
    });
  });

  test.each([
    ['PAYMENT_API_URL', 'http://gateway.example.com'],
    ['PAYMENT_API_URL', 'https://user@gateway.example.com'],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1?key=1'],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1#part'],
    ['PAYMENT_API_URL', 'gateway.example.com'],
    ['PAYMENT_API_URL', 'https:///v1'],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1?'],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1#'],
    ['PAYMENT_API_URL', ' https://gateway.example.com/v1 '],
    ['PAYMENT_API_URL', 'https://:password@gateway.example.com'],
    ['PAYMENT_API_URL', 'https://gateway.example.com '],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1 '],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1\\'],
    ['PAYMENT_API_URL', 'https://gateway.example.com:99999'],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1\u200b'],
    ['PAYMENT_API_URL', 'https://gateway.example.com/v1\u0001'],
    ['PAYMENT_PUBLIC_KEY', ' public-key\n'],
    ['PAYMENT_SECRETS_PATH', '/store-test/payment'],
    ['PAYMENT_SECRETS_PATH', 'store-test/payment/'],
    ['DYNAMODB_ENDPOINT', 'http://user@localhost:8000'],
    ['ALLOWED_ORIGINS', '*'],
    ['ALLOWED_ORIGINS', 'https://shop.example.com/cart'],
    ['ALLOWED_ORIGINS', 'http://shop.example.com'],
    ['ALLOWED_ORIGINS', 'http://localhost.example.com'],
    ['BASE_FEE_IN_CENTS', '-1'],
    ['BASE_FEE_IN_CENTS', '99999999999999999999'],
    ['DELIVERY_FEE_IN_CENTS', '10.5'],
    ['DYNAMODB_ENDPOINT', 'http://database.example.com'],
    ['DYNAMODB_ENDPOINT', 'http://localhost:1@database.example.com'],
    ['DYNAMODB_ENDPOINT', 'http://:password@localhost:8000'],
    ['PAYMENT_SECRETS_PATH', 'store-test/payment'],
  ])('refuses %s = %s without repeating it', (name, value) => {
    const error = failure({ ...environment, [name]: value });

    expect(error.settings).toEqual([name]);
    expect(error.message).toBe(`Invalid settings: ${name}`);
  });

  test('removes every trailing slash from the base URL', () => {
    const config = loadConfig({
      ...environment,
      PAYMENT_API_URL: 'https://gateway.example.com/v1//',
    });

    expect(config.checkout.paymentApiUrl).toBe(
      'https://gateway.example.com/v1',
    );
  });

  test('requires the secrets path in a deployed function', () => {
    const error = failure({
      ...environment,
      AWS_LAMBDA_FUNCTION_NAME: 'store',
    });

    expect(error.settings).toEqual(['PAYMENT_SECRETS_PATH']);
  });

  test('names the missing secrets path along with other faults', () => {
    const error = failure({
      ...environment,
      AWS_REGION: '',
      AWS_LAMBDA_FUNCTION_NAME: 'store',
    });

    expect(error.settings).toEqual(['AWS_REGION', 'PAYMENT_SECRETS_PATH']);
  });

  test('names every missing setting at once', () => {
    expect(failure({}).settings.toSorted()).toEqual(
      Object.keys(environment).toSorted(),
    );
  });
});
