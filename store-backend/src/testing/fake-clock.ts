import type { FakeClock } from './fake-clock.types.js';

export const createFakeClock = (
  start = '2026-01-10T12:00:00.000Z',
): FakeClock => {
  let current = new Date(start).getTime();
  return {
    now: (): Date => new Date(current),
    advance: (milliseconds: number): void => {
      current += milliseconds;
    },
  };
};
