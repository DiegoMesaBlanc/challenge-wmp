import { describe, expect, test } from '@jest/globals';

import { buildPath } from './build-path';

describe('buildPath', () => {
  test('joins the segments under one slash each', () => {
    expect(buildPath(['transactions', 'abc', 'payment'])).toBe(
      '/transactions/abc/payment',
    );
  });

  test.each([
    ['a slash', 'a/b', 'a%2Fb'],
    ['a question mark', 'a?b=1', 'a%3Fb%3D1'],
    ['a hash', 'a#b', 'a%23b'],
    ['a space', 'a b', 'a%20b'],
    ['a dot segment', '.', '%2E'],
    ['a parent segment', '..', '%2E%2E'],
  ])('encodes %s so it stays inside its segment', (_, segment, encoded) => {
    expect(buildPath(['products', segment])).toBe(`/products/${encoded}`);
  });
});
