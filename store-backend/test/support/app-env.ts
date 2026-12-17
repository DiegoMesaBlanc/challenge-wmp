// The settings the application needs to start, all of them placeholders.
export const useAppEnvironment = (dynamoEndpoint = 'http://127.0.0.1:1') => {
  Object.assign(process.env, {
    AWS_REGION: 'local',
    AWS_ACCESS_KEY_ID: 'local',
    AWS_SECRET_ACCESS_KEY: 'local',
    PRODUCTS_TABLE: 'products',
    TRANSACTIONS_TABLE: 'transactions',
    CUSTOMERS_TABLE: 'customers',
    DELIVERIES_TABLE: 'deliveries',
    DYNAMODB_ENDPOINT: dynamoEndpoint,
    PAYMENT_PUBLIC_KEY: 'pub_test_placeholder',
    PAYMENT_API_URL: 'https://gateway.example.com/v1',
    PAYMENT_PRIVATE_KEY: 'priv_test_placeholder',
    PAYMENT_EVENTS_SECRET: 'events_test_placeholder',
    PAYMENT_INTEGRITY_SECRET: 'integrity_test_placeholder',
    ALLOWED_ORIGINS: '',
    BASE_FEE_IN_CENTS: '250000',
    DELIVERY_FEE_IN_CENTS: '500000',
  });
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  delete process.env.PAYMENT_SECRETS_PATH;
};
