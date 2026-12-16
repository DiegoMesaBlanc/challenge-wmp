import { jest } from '@jest/globals';

import type { StubDynamo } from './stub-dynamo.types.js';

// Socket events are real; only the timers are controlled.
export const nextEvent = () => new Promise((resolve) => setImmediate(resolve));

export const fakeTimers = () =>
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });

// Waits on the socket alone: no fake time passes, however slow the socket is.
export const untilReceived = async (stub: StubDynamo, count: number) => {
  while (stub.requests.length < count) await nextEvent();
};
