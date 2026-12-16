import type { Clock } from '../domain/ports/clock.js';

export interface FakeClock extends Clock {
  advance(milliseconds: number): void;
}
