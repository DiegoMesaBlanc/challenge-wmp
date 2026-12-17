import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

import { DomainFailure } from './domain-failure.js';
import { ERROR_STATUSES } from './error-statuses.js';
import { HTTP_ERROR } from './http-error-codes.js';

// Every error leaves as a code: no message, stack or input reaches the caller.
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const [status, code] = this.describe(exception);

    response.status(status).json({ error: { code } });
  }

  private describe(exception: unknown): readonly [number, string] {
    if (exception instanceof DomainFailure) {
      return [ERROR_STATUSES[exception.code], exception.code];
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status === HttpStatus.NOT_FOUND) {
        return [status, HTTP_ERROR.ROUTE_NOT_FOUND];
      }
      if (status === HttpStatus.TOO_MANY_REQUESTS) {
        return [status, HTTP_ERROR.RATE_LIMITED];
      }
      // Bad input, such as a body that is too large or in an unknown charset.
      return status < HttpStatus.INTERNAL_SERVER_ERROR
        ? [status, HTTP_ERROR.VALIDATION_FAILED]
        : [status, HTTP_ERROR.INTERNAL_ERROR];
    }

    // The error name alone: a message may repeat what was requested.
    this.logger.error((Object(exception) as Partial<Error>).name);
    return [HttpStatus.INTERNAL_SERVER_ERROR, HTTP_ERROR.INTERNAL_ERROR];
  }
}
