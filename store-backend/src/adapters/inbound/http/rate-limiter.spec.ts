import { describe, expect, test } from '@jest/globals';

import { createRateLimiter } from './rate-limiter.js';

const limit = { ttl: 60_000, limit: 2 };

describe('createRateLimiter', () => {
  test('lets the allowed hits through and then says when to come back', () => {
    let time = 0;
    const limiter = createRateLimiter(() => time);

    expect(limiter.hit('a', limit)).toEqual({ allowed: true });
    expect(limiter.hit('a', limit)).toEqual({ allowed: true });
    time = 15_500;
    expect(limiter.hit('a', limit)).toEqual({
      allowed: false,
      retryAfterSeconds: 45,
      firstRefusal: true,
    });
  });

  test('counts each key on its own and starts again after the window', () => {
    let time = 0;
    const limiter = createRateLimiter(() => time);
    limiter.hit('a', limit);
    limiter.hit('a', limit);

    expect(limiter.hit('b', limit)).toEqual({ allowed: true });
    time = 60_000;
    expect(limiter.hit('a', limit)).toEqual({ allowed: true });
  });

  test('forgets the windows that ended when it tracks too many callers', () => {
    let time = 0;
    const limiter = createRateLimiter(() => time);
    for (let caller = 0; caller < 10_000; caller += 1) {
      limiter.hit(`caller-${caller}`, limit);
    }
    time = 60_000;

    // The sweep runs on this hit; an old caller then starts from zero.
    limiter.hit('new', limit);
    expect(limiter.hit('caller-1', { ttl: 60_000, limit: 1 })).toEqual({
      allowed: true,
    });
  });

  test('drops the oldest caller when every tracked window is still running', () => {
    const limiter = createRateLimiter(() => 0);
    const once = { ttl: 60_000, limit: 1 };
    for (let caller = 0; caller < 10_000; caller += 1) {
      limiter.hit(`caller-${caller}`, once);
    }

    limiter.hit('new', once);

    expect(limiter.hit('caller-0', once)).toEqual({ allowed: true });
    expect(limiter.hit('caller-5000', once)).toMatchObject({ allowed: false });
  });

  test('flags only the first refusal of a key in a window', () => {
    let time = 0;
    const limiter = createRateLimiter(() => time);
    limiter.hit('a', limit);
    limiter.hit('a', limit);

    expect(limiter.hit('a', limit)).toMatchObject({ firstRefusal: true });
    expect(limiter.hit('a', limit)).toMatchObject({ firstRefusal: false });
    expect(limiter.hit('a', limit)).toMatchObject({ firstRefusal: false });

    // Another key has its own flag.
    limiter.hit('b', limit);
    limiter.hit('b', limit);
    expect(limiter.hit('b', limit)).toMatchObject({ firstRefusal: true });

    // A new window reports its first refusal again.
    time = 60_000;
    limiter.hit('a', limit);
    limiter.hit('a', limit);
    expect(limiter.hit('a', limit)).toMatchObject({
      allowed: false,
      firstRefusal: true,
    });
  });
});
