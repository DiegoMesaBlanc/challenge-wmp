import { readFileSync } from 'node:fs';

import { describe, expect, test } from '@jest/globals';

import { TIME_BUDGET } from './time-budgets.js';

describe('TIME_BUDGET', () => {
  test('is the same function timeout as the deployment template', () => {
    const template = readFileSync(
      new URL('../../../template.yaml', import.meta.url),
      'utf8',
    );
    const timeouts = [...template.matchAll(/^\s+Timeout:\s*(\d+)\s*$/gm)];

    // The template names one function; a second one needs its own budget.
    expect(timeouts).toHaveLength(1);
    expect(Number(timeouts[0]?.[1]) * 1000).toBe(
      TIME_BUDGET.FUNCTION_TIMEOUT_MS,
    );
  });

  test('keeps every share of a request inside the function timeout', () => {
    const {
      FUNCTION_TIMEOUT_MS,
      REQUEST_MS,
      GATEWAY_SEND_MS,
      GATEWAY_LOOKUP_MS,
      SUBMIT_MS,
    } = TIME_BUDGET;

    expect(REQUEST_MS).toBeLessThan(FUNCTION_TIMEOUT_MS);
    expect(GATEWAY_SEND_MS).toBeLessThanOrEqual(REQUEST_MS);
    expect(GATEWAY_LOOKUP_MS).toBeLessThanOrEqual(REQUEST_MS);
    // A charge is only started in the first SUBMIT_MS and then takes up to
    // GATEWAY_SEND_MS: both must fit in the request.
    expect(SUBMIT_MS + GATEWAY_SEND_MS).toBeLessThanOrEqual(REQUEST_MS);
  });

  test('bounds one attempt below the whole call, and releases abandoned reservations after the function can no longer run', () => {
    const {
      DEPENDENCY_CALL_MS,
      ATTEMPT_CONNECT_MS,
      ATTEMPT_REQUEST_MS,
      FUNCTION_TIMEOUT_MS,
      UNCLAIMED_RELEASE_MS,
    } = TIME_BUDGET;

    expect(ATTEMPT_CONNECT_MS + ATTEMPT_REQUEST_MS).toBeLessThan(
      DEPENDENCY_CALL_MS,
    );
    expect(UNCLAIMED_RELEASE_MS).toBeGreaterThan(FUNCTION_TIMEOUT_MS);
  });
});
