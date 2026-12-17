import { describe, expect, jest, test } from '@jest/globals';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';

import type { DomainErrorCode } from '../../../domain/errors/domain-error.js';
import { DomainFailure } from './domain-failure.js';
import { ErrorFilter } from './error.filter.js';

const answer = (exception: unknown) => {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;

  new ErrorFilter().catch(exception, host);

  return { status: status.mock.calls, body: json.mock.calls };
};

describe('ErrorFilter', () => {
  test.each<[DomainErrorCode, number]>([
    ['PRODUCT_NOT_FOUND', 404],
    ['TRANSACTION_NOT_FOUND', 404],
    ['CUSTOMER_NOT_FOUND', 404],
    ['DELIVERY_NOT_FOUND', 404],
    ['OUT_OF_STOCK', 409],
    ['IDEMPOTENCY_CONFLICT', 409],
    ['INVALID_EVENT_SIGNATURE', 401],
    ['SERVICE_BUSY', 503],
  ])('answers %s with %i', (code, status) => {
    expect(answer(new DomainFailure(code))).toEqual({
      status: [[status]],
      body: [[{ error: { code } }]],
    });
  });

  test.each([
    [new NotFoundException(), 404, 'ROUTE_NOT_FOUND'],
    [new BadRequestException('secret input'), 400, 'VALIDATION_FAILED'],
    [new PayloadTooLargeException(), 413, 'VALIDATION_FAILED'],
    [new HttpException('x', HttpStatus.TOO_MANY_REQUESTS), 429, 'RATE_LIMITED'],
    [new ServiceUnavailableException('detail'), 503, 'INTERNAL_ERROR'],
  ])('keeps the status of %s and only a code', (exception, status, code) => {
    expect(answer(exception)).toEqual({
      status: [[status]],
      body: [[{ error: { code } }]],
    });
  });

  test('hides an unexpected error and logs only its name', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockReturnValue();

    expect(answer(new TypeError('secret detail'))).toEqual({
      status: [[500]],
      body: [[{ error: { code: 'INTERNAL_ERROR' } }]],
    });
    expect(log.mock.calls).toEqual([['TypeError']]);
    log.mockRestore();
  });
});
