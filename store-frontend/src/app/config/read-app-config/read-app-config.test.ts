import { describe, expect, test } from '@jest/globals';

import { readAppConfig } from './read-app-config';

const env = {
  VITE_API_URL: 'https://api.example.com/',
  VITE_GATEWAY_ORIGINS: 'https://gateway.example.com',
  DEV: false,
};

describe('readAppConfig', () => {
  test('keeps the API address and reduces each gateway address to its origin', () => {
    expect(
      readAppConfig({
        ...env,
        VITE_GATEWAY_ORIGINS:
          ' https://gateway.example.com/v1 , https://other.example.com ',
      }),
    ).toEqual({
      ok: true,
      config: {
        apiUrl: 'https://api.example.com',
        gatewayOrigins: [
          'https://gateway.example.com',
          'https://other.example.com',
        ],
      },
    });
  });

  test.each([
    [{ VITE_API_URL: undefined }, 'VITE_API_URL is not set'],
    [
      { VITE_API_URL: 'http://api.example.com' },
      'VITE_API_URL must use https, or http on localhost',
    ],
    [{ VITE_GATEWAY_ORIGINS: undefined }, 'VITE_GATEWAY_ORIGINS is not set'],
    [{ VITE_GATEWAY_ORIGINS: ' , ' }, 'VITE_GATEWAY_ORIGINS is not set'],
    [
      { VITE_GATEWAY_ORIGINS: 'http://gateway.example.com' },
      'VITE_GATEWAY_ORIGINS must use https, or http on localhost',
    ],
    [
      { VITE_GATEWAY_ORIGINS: 'https://good.example.com,not an address' },
      'VITE_GATEWAY_ORIGINS is not a valid address',
    ],
  ])(
    'answers with the problem, not an exception, for the settings %p',
    (change, problem) => {
      expect(readAppConfig({ ...env, ...change })).toEqual({
        ok: false,
        problem,
      });
    },
  );

  test('accepts plain http only for the machine of the developer', () => {
    expect(
      readAppConfig({ ...env, VITE_API_URL: 'http://localhost:3000' }),
    ).toMatchObject({ ok: true, config: { apiUrl: 'http://localhost:3000' } });
  });
});
