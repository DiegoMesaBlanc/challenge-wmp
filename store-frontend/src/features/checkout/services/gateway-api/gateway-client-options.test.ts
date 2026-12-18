import { describe, expect, test } from '@jest/globals';

import { ApiError } from '../../../../shared/api/api-error/api-error';
import { ConfigError } from '../../../../shared/config/config-error/config-error';
import { readGatewayClientOptions } from './gateway-client-options';

const config = {
  paymentApiUrl: 'https://gateway.example.com/v1/',
  publicKey: 'pub_test_key',
};
const allowed = ['https://gateway.example.com'];

describe('readGatewayClientOptions', () => {
  test('points at the gateway with the public key and a time limit', () => {
    expect(readGatewayClientOptions(config, allowed)).toMatchObject({
      baseUrl: 'https://gateway.example.com/v1',
      timeoutMs: 20_000,
      headers: { Authorization: 'Bearer pub_test_key' },
    });
  });

  test('reports every refusal of the gateway under its own code', () => {
    const { readErrorCode } = readGatewayClientOptions(config, allowed);

    expect(readErrorCode?.({ error: { type: 'INPUT_VALIDATION_ERROR' } })).toBe(
      'GATEWAY_REJECTED',
    );
  });

  test.each([
    'http://gateway.example.com/v1',
    'https://user:secret@gateway.example.com',
    'not an address',
  ])(
    'refuses the gateway address %p and names the setting',
    (paymentApiUrl) => {
      expect(() =>
        readGatewayClientOptions({ ...config, paymentApiUrl }, allowed),
      ).toThrow(ConfigError);
      expect(() =>
        readGatewayClientOptions({ ...config, paymentApiUrl }, allowed),
      ).toThrow(/^paymentApiUrl /);
    },
  );

  test.each([
    'https://evil.example.net/v1',
    'https://gateway.example.com.evil.net/v1',
    'https://gateway.example.com:8443/v1',
    'https://sub.gateway.example.com/v1',
  ])(
    'refuses a gateway outside the allowed origins before using it (%s)',
    (paymentApiUrl) => {
      const attempt = () =>
        readGatewayClientOptions({ ...config, paymentApiUrl }, allowed);

      expect(attempt).toThrow(ApiError);
      expect(attempt).toThrow('GATEWAY_NOT_ALLOWED');
    },
  );

  test('refuses every gateway when no origin is allowed', () => {
    expect(() => readGatewayClientOptions(config, [])).toThrow(
      'GATEWAY_NOT_ALLOWED',
    );
  });
});
