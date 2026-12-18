import { describe, expect, test } from '@jest/globals';

import { ConfigError } from '../../config/config-error/config-error';
import { readApiBaseUrl } from './api-base-url';

describe('readApiBaseUrl', () => {
  test.each([
    [
      'https://abc.lambda-url.us-east-2.on.aws/',
      'https://abc.lambda-url.us-east-2.on.aws',
    ],
    ['https://api.example.com/v1/', 'https://api.example.com/v1'],
    ['http://localhost:3000', 'http://localhost:3000'],
    ['http://127.0.0.1:3000/', 'http://127.0.0.1:3000'],
  ])('accepts %s', (value, expected) => {
    expect(readApiBaseUrl(value)).toBe(expected);
  });

  test('names the setting that was refused', () => {
    expect(() =>
      readApiBaseUrl('http://api.example.com', 'paymentApiUrl'),
    ).toThrow('paymentApiUrl must use https');
    expect(() => readApiBaseUrl('http://api.example.com')).toThrow(
      'VITE_API_URL must use https',
    );
  });

  test.each([
    ['nothing', undefined],
    ['an empty text', ''],
    ['text that is not an address', 'not a url'],
    ['a prefix with no host', 'https://'],
    ['plain http on a public host', 'http://api.example.com'],
    ['a host that only starts like localhost', 'http://localhost.evil.com'],
    ['credentials before a local host', 'http://localhost:1@evil.com'],
    ['credentials before a secure host', 'https://user:pass@api.example.com'],
    ['a query', 'https://api.example.com/?a=1'],
    ['a fragment', 'https://api.example.com/#a'],
    ['another scheme', 'ftp://api.example.com'],
  ])('refuses %s', (_, value) => {
    expect(() => readApiBaseUrl(value)).toThrow(ConfigError);
  });
});
