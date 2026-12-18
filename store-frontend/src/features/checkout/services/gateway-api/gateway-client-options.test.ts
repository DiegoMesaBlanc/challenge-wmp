import { describe, expect, test } from '@jest/globals';

import { ConfigError } from '../../../../shared/config/config-error/config-error';
import { readGatewayClientOptions } from './gateway-client-options';

const config = {
  paymentApiUrl: 'https://gateway.example.com/v1/',
  publicKey: 'pub_test_key',
};

describe('readGatewayClientOptions', () => {
  test('points at the gateway with the public key and a time limit', () => {
    expect(readGatewayClientOptions(config)).toMatchObject({
      baseUrl: 'https://gateway.example.com/v1',
      timeoutMs: 20_000,
      headers: { Authorization: 'Bearer pub_test_key' },
    });
  });

  test('reports every refusal of the gateway under its own code', () => {
    const { readErrorCode } = readGatewayClientOptions(config);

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
        readGatewayClientOptions({ ...config, paymentApiUrl }),
      ).toThrow(ConfigError);
      expect(() =>
        readGatewayClientOptions({ ...config, paymentApiUrl }),
      ).toThrow(/^paymentApiUrl /);
    },
  );
});
