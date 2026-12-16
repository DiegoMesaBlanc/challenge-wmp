import { describe, expect, test } from '@jest/globals';

import { localEndpoint } from '../support/local-endpoint.js';

describe('localEndpoint', () => {
  test.each(['http://localhost:8000', 'http://127.0.0.1:8123'])(
    'accepts %s',
    (value) => {
      expect(localEndpoint(value)).toBe(value);
    },
  );

  test.each([
    undefined,
    '',
    'https://dynamodb.us-east-2.amazonaws.com',
    'https://localhost:8000',
    'http://localhost.example.com:8000',
    'http://localhost:8000@example.com',
    'http://user@127.0.0.1:8000',
    'http://example.com/localhost',
  ])('refuses %s', (value) => {
    expect(() => localEndpoint(value)).toThrow(/DYNAMODB_ENDPOINT/);
  });
});
