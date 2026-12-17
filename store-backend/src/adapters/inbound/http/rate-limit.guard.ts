import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import {
  RATE_LIMIT_KEY,
  SKIP_RATE_LIMIT_KEY,
} from './rate-limit.decorators.js';
import { READ_LIMIT } from './rate-limits.js';
import { createRateLimiter } from './rate-limiter.js';
import type { RateLimit } from './rate-limiter.types.js';

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly limiter = createRateLimiter(Date.now);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (
      this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT_KEY, targets)
    ) {
      return true;
    }

    const limit =
      this.reflector.getAllAndOverride<RateLimit | undefined>(
        RATE_LIMIT_KEY,
        targets,
      ) ?? READ_LIMIT;
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    // A route has its own count, so reading never uses up the writes.
    const key = `${request.ip ?? 'unknown'}|${context.getClass().name}.${context.getHandler().name}`;

    const decision = this.limiter.hit(key, limit);
    if (decision.allowed) return true;

    http
      .getResponse<Response>()
      .setHeader('Retry-After', String(decision.retryAfterSeconds));
    throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
  }
}
