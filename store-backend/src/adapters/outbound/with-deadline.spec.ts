import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';

import { withDeadline } from './with-deadline.js';

describe('withDeadline', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('returns what the operation returns and leaves no timer behind', async () => {
    const value = await withDeadline(1000, () => Promise.resolve('done'));

    expect(value).toBe('done');
    expect(jest.getTimerCount()).toBe(0);
  });

  test('passes on the failure of the operation and leaves no timer behind', async () => {
    await expect(
      withDeadline(1000, () => Promise.reject(new TypeError('failed'))),
    ).rejects.toThrow('failed');
    expect(jest.getTimerCount()).toBe(0);
  });

  test('aborts the signal when the limit is reached, and not before', async () => {
    let signal: AbortSignal | undefined;
    const pending = withDeadline(
      1000,
      (received) =>
        new Promise<string>((resolve) => {
          signal = received;
          received.addEventListener('abort', () => resolve('aborted'));
        }),
    );

    jest.advanceTimersByTime(999);
    expect(signal?.aborted).toBe(false);
    jest.advanceTimersByTime(1);

    await expect(pending).resolves.toBe('aborted');
    expect(signal?.aborted).toBe(true);
  });
});
